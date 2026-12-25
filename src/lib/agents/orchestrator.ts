import { readStore } from "../reader/read-store";
import { UrlError, type Resolver } from "../reader/url-guard";
import { samplePosts, SAMPLE_BUSINESSES } from "../samples/posts";
import { sampleByHost, sampleById, sampleFetch, type SampleStore } from "../samples/stores";
import { communityRules, redditConfigured, searchReddit } from "../sources/reddit";
import { searchBusinesses, serperConfigured } from "../sources/serper";
import type { AgentStep, Business, BuyerLead, Draft, PageSnap, PartnerLead, Post, Product, RunResult, Sender, StoreProfile, StoreSnapshot } from "../types";
import { aiMode, emailWithAI, replyWithAI, type Env } from "./ai";
import { auditStore } from "./auditor";
import { scorePost, writeReplyRules } from "./buyers";
import { planKeywords } from "./keywords";
import { dedupeBusinesses, partnerTypes, scoreBusiness, writeEmailRules, type PartnerType } from "./partners";
import { profileStore } from "./profiler";
import { failures, passes, reviewEmail, reviewReply } from "./reviewer";

export const SAMPLE_SENDERS: Record<string, Sender> = {
  "kettle-crane": { name: "Maya Chen", storeName: "Kettle & Crane", email: "maya@kettleandcrane.example", address: "100 Sample St, Portland, OR 97201" },
  "pawsome-threads": { name: "Jess Morales", storeName: "Pawsome Threads", email: "jess@pawsomethreads.example", address: "200 Sample Ave, Asheville, NC 28801" },
  "lumen-desk": { name: "Omar Haddad", storeName: "Lumen Desk Co.", email: "omar@lumendesk.example", address: "300 Sample Blvd, Austin, TX 78701" },
};

export interface RunInput {
  url?: string;
  sample?: string;
  sender?: Partial<Sender>;
  /** Max revisions the reviewer may request from the AI writer (0-3). */
  maxRevisions?: number;
}

export interface RunDeps {
  env?: Env;
  fetch?: typeof fetch;
  resolve?: Resolver;
  now?: () => number;
}

const MAX_BUYERS = 10;
const MAX_PARTNERS = 6;

async function timed<T>(fn: () => Promise<T> | T, now: () => number): Promise<[T, number]> {
  const t = now();
  const out = await fn();
  return [out, Math.max(1, now() - t)];
}

async function draftReply(lead: Omit<BuyerLead, "draft">, profile: StoreProfile, products: Product[], env: Env, f: typeof fetch, maxRevisions: number): Promise<Draft> {
  const review = (text: string) => reviewReply(text, lead.post, profile, products);
  const rules = writeReplyRules(lead, profile, products);
  if (aiMode(env) !== "rules") {
    let feedback: string[] = [];
    for (let attempt = 0; attempt <= maxRevisions; attempt++) {
      try {
        const text = await replyWithAI(lead, profile, products, feedback, env, f);
        const checks = review(text);
        if (passes(checks)) return { text, checks, approvedByReviewer: true, revisions: attempt, mentionsStore: checks.find((c) => c.id === "disclosure")?.message !== "Doesn't mention the store" };
        feedback = failures(checks);
      } catch {
        break;
      }
    }
  }
  const checks = review(rules.text);
  return { text: rules.text, checks, approvedByReviewer: passes(checks), revisions: 0, mentionsStore: rules.mentionsStore };
}

async function draftEmail(lead: Omit<PartnerLead, "draft">, type: PartnerType, profile: StoreProfile, sender: Sender, storeUrl: string, env: Env, f: typeof fetch, maxRevisions: number): Promise<Draft> {
  const rules = writeEmailRules(lead, type, profile, sender, storeUrl);
  const footer = rules.body.slice(rules.body.indexOf("\n\nThanks,"));
  if (aiMode(env) !== "rules") {
    let feedback: string[] = [];
    for (let attempt = 0; attempt <= maxRevisions; attempt++) {
      try {
        const out = await emailWithAI(lead, type.angle, type.ask, profile, sender, feedback, env, f);
        const body = `${out.body.trim()}${footer}`;
        const checks = reviewEmail(out.subject, body, sender, lead.business);
        // Missing sender details can't be fixed by rewriting, so they don't trigger a revision.
        const fixable = checks.filter((c) => !c.ok && !["sender", "address", "no-placeholders"].includes(c.id));
        if (!fixable.length) return { text: body, subject: out.subject, checks, approvedByReviewer: passes(checks), revisions: attempt, mentionsStore: true };
        feedback = fixable.map((c) => c.message);
      } catch {
        break;
      }
    }
  }
  const checks = reviewEmail(rules.subject, rules.body, sender, lead.business);
  return { text: rules.body, subject: rules.subject, checks, approvedByReviewer: passes(checks), revisions: 0, mentionsStore: true };
}

/** Resolves a sample id or URL and runs the Reader agent on it. Sample domains always use the sample data. */
export async function readTarget(input: { url?: string; sample?: string }, deps: RunDeps = {}): Promise<{ snap: StoreSnapshot; sample?: SampleStore }> {
  const env = deps.env ?? process.env;
  let sample: SampleStore | undefined = input.sample ? sampleById(input.sample) : undefined;
  if (input.sample && !sample) throw new UrlError("invalid_url", `Unknown sample store "${input.sample}".`);
  if (!sample && input.url) {
    try {
      sample = sampleByHost(new URL(/^https?:\/\//i.test(input.url) ? input.url : `https://${input.url}`).hostname);
    } catch {
      // not a sample; the reader reports invalid URLs
    }
  }
  const snap = sample ? await readStore(`https://${sample.host}/`, { ...sampleFetch(sample), env, source: "sample" }) : await readStore(input.url ?? "", { fetch: deps.fetch ?? fetch, resolve: deps.resolve, env, source: "live" });
  return { snap, sample };
}

/** Audit, profile and keyword plan only: no outreach searches. */
export async function analyzeStore(input: { url?: string; sample?: string }, deps: RunDeps = {}) {
  const { snap } = await readTarget(input, deps);
  const audit = auditStore(snap);
  const profile = profileStore(snap);
  const keywords = planKeywords(snap, profile);
  const { pages, ...rest } = snap;
  return { store: { ...rest, pages: pages.map(stripText) }, audit, profile, keywords };
}

const stripText = (p: PageSnap): Omit<PageSnap, "text"> => {
  const { text, ...rest } = p;
  void text;
  return rest;
};

/**
 * Runs the whole agent team on one store: Reader -> Auditor -> Profiler -> Keyword planner ->
 * Buyer finder -> Reply writer -> Partner finder -> Email writer, with the Reviewer checking every draft.
 * Nothing is posted or sent: every draft waits for the owner's approval.
 */
export async function runAgent(input: RunInput, deps: RunDeps = {}): Promise<RunResult> {
  const env = deps.env ?? process.env;
  const f = deps.fetch ?? fetch;
  const now = deps.now ?? Date.now;
  const steps: AgentStep[] = [];
  const notes: string[] = [];
  const maxRevisions = Math.max(0, Math.min(3, input.maxRevisions ?? 2));
  const ai = aiMode(env);

  const [{ snap, sample }, readMs] = await timed(() => readTarget(input, { ...deps, env, fetch: f }), now);
  // Sample stores report their simulated load times; live stores are timed for real.
  const readTime = sample ? snap.pages.reduce((a, p) => Math.max(a, p.loadMs), 0) : readMs;
  steps.push({ agent: "reader", label: "Read the store", detail: `${snap.pages.length} pages and ${snap.products.length} products from ${new URL(snap.url).hostname}${sample ? " (sample store)" : ""}. Platform: ${snap.platform}.`, ms: Math.max(1, readTime), mode: sample ? "sample" : "live" });

  // 2-4. Auditor, Profiler, Keyword planner (deterministic and grounded in what was read)
  const [audit, auditMs] = await timed(() => auditStore(snap), now);
  steps.push({ agent: "auditor", label: "Audited the store", detail: `Score ${audit.score}/100 (${audit.grade}). ${audit.issues.filter((i) => i.severity === "critical" || i.severity === "high").length} serious problems, ${audit.passed.length} checks passed.`, ms: auditMs, mode: "rules" });
  const [profile, profMs] = await timed(() => profileStore(snap), now);
  steps.push({ agent: "profiler", label: "Worked out what you sell", detail: profile.terms.length ? `Search terms: ${profile.terms.slice(0, 4).join(", ")}${profile.location ? `. Based in ${profile.location}` : ""}.` : "Couldn't find product terms on the pages read.", ms: profMs, mode: "rules" });
  const [keywords, kwMs] = await timed(() => planKeywords(snap, profile), now);
  steps.push({ agent: "keywords", label: "Planned keywords", detail: `${keywords.length} buyer searches, ${keywords.filter((k) => k.coverage !== "covered").length} without a page built for them yet.`, ms: kwMs, mode: "rules" });

  // 5-6. Buyer finder + reply writer
  let posts: Post[] = [];
  let postsMode: RunResult["modes"]["posts"] = "none";
  const [, findMs] = await timed(async () => {
    if (sample) {
      posts = samplePosts(now());
      postsMode = "sample";
    } else if (redditConfigured(env) && profile.terms.length) {
      try {
        posts = await searchReddit(profile.terms, env, f);
        postsMode = "reddit";
        const rules = await communityRules(posts.slice(0, 20).map((p) => p.community), env, f);
        posts = posts.map((p) => ({ ...p, rules: rules[p.community] }));
      } catch (e) {
        notes.push(`Reddit search failed (${e instanceof Error ? e.message : "error"}), so no buyer posts were found this time.`);
      }
    } else notes.push("Live buyer-post search needs Reddit API keys (REDDIT_CLIENT_ID and REDDIT_CLIENT_SECRET). Try a sample store to see this step.");
  }, now);
  const scored = posts.map((p) => scorePost(p, profile, snap.products, now())).filter((l) => l.score > 0).sort((a, b) => b.score - a.score).slice(0, MAX_BUYERS);
  steps.push({ agent: "buyers", label: "Found people asking to buy", detail: postsMode === "none" ? "Skipped: no post source connected." : `Searched ${posts.length} public posts: ${scored.filter((l) => l.tier === "hot").length} hot and ${scored.filter((l) => l.tier === "warm").length} warm buyers.`, ms: findMs, mode: postsMode === "none" ? "skipped" : postsMode === "reddit" ? "live" : "sample" });
  const [buyers, replyMs] = await timed(() => Promise.all(scored.map(async (l): Promise<BuyerLead> => ({ ...l, draft: l.tier === "cold" ? null : await draftReply(l, profile, snap.products, env, f, maxRevisions) }))), now);
  const replies = buyers.filter((b) => b.draft);
  if (replies.length) steps.push({ agent: "replier", label: "Drafted helpful replies", detail: `${replies.length} replies, helpful first, with a disclosure wherever the store is mentioned.`, ms: replyMs, mode: ai === "rules" ? "rules" : "ai" });

  // 7-8. Partner finder + email writer
  const sender: Sender = { ...(sample ? SAMPLE_SENDERS[sample.id] : { name: "", storeName: profile.name, email: "", address: "" }), ...Object.fromEntries(Object.entries(input.sender ?? {}).filter(([, v]) => typeof v === "string" && v.trim())) };
  const types = partnerTypes(profile);
  let businesses: (Business & { type?: string; query?: string })[] = [];
  let bizMode: RunResult["modes"]["businesses"] = "none";
  const [, bizMs] = await timed(async () => {
    if (sample) {
      businesses = SAMPLE_BUSINESSES.filter((b) => b.vertical === sample!.vertical);
      bizMode = "sample";
    } else if (serperConfigured(env) && profile.terms.length) {
      try {
        businesses = dedupeBusinesses(await searchBusinesses(types.map((t) => t.query), profile.location ?? "", env, f));
        bizMode = "serper";
      } catch (e) {
        notes.push(`Business search failed (${e instanceof Error ? e.message : "error"}).`);
      }
    } else notes.push("Live partner search needs a search API key (SERPER_API_KEY). Try a sample store to see this step.");
  }, now);
  const partnerLeads = businesses
    .map((b) => {
      const type = types.find((t) => t.key === b.type) ?? types.find((t) => t.query === b.query) ?? types[0];
      return { lead: scoreBusiness(b, type, profile), type };
    })
    .sort((a, b) => b.lead.score - a.lead.score)
    .slice(0, MAX_PARTNERS);
  steps.push({ agent: "partners", label: "Found businesses to partner with", detail: bizMode === "none" ? "Skipped: no business search connected." : `${partnerLeads.length} businesses that could stock, resell or bulk-buy your products.`, ms: bizMs, mode: bizMode === "none" ? "skipped" : bizMode === "serper" ? "live" : "sample" });
  const [partners, emailMs] = await timed(() => Promise.all(partnerLeads.map(async ({ lead, type }): Promise<PartnerLead> => ({ ...lead, draft: lead.score >= 40 ? await draftEmail(lead, type, profile, sender, snap.origin, env, f, maxRevisions) : null }))), now);
  const emails = partners.filter((p) => p.draft);
  if (emails.length) steps.push({ agent: "emailer", label: "Drafted partner emails", detail: `${emails.length} short emails with your details and an opt-out line.`, ms: emailMs, mode: ai === "rules" ? "rules" : "ai" });

  const drafts = [...replies.map((r) => r.draft!), ...emails.map((e) => e.draft!)];
  if (drafts.length) {
    const ok = drafts.filter((d) => d.approvedByReviewer).length;
    const revised = drafts.reduce((a, d) => a + d.revisions, 0);
    steps.push({ agent: "reviewer", label: "Checked every draft", detail: `${ok} of ${drafts.length} passed every check${revised ? `, after ${revised} rewrite${revised > 1 ? "s" : ""}` : ""}. Nothing is posted or sent without your approval.`, ms: 1, mode: "rules" });
  }
  if (emails.some((e) => e.draft?.checks.some((c) => c.id === "address" && !c.ok))) notes.push("Add your name and business address in Settings: the law requires them in commercial emails, so those drafts can't be approved until they're filled in.");

  const { pages, ...rest } = snap;
  return {
    store: { ...rest, pages: pages.map(stripText) },
    audit,
    profile,
    keywords,
    buyers,
    partners,
    steps,
    modes: { ai, posts: postsMode, businesses: bizMode },
    notes,
    sender,
  };
}
