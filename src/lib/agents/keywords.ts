import { containsTerm, STOP, stems, titleCase } from "../text";
import type { Intent, KeywordIdea, PageSnap, StoreProfile, StoreSnapshot } from "../types";

const MODIFIERS = new Set(["best", "buy", "online", "how", "choose", "vs", "under", "near", "me", "guide", "for", "gift", "gifts", "worth", "it", "is", "are", "do", "need", "cheap", "affordable", "in"]);
const coreOf = (kw: string) => kw.split(" ").filter((w) => !MODIFIERS.has(w) && !STOP.has(w) && !/^\$?\d/.test(w)).join(" ");

const priceStep = (n: number) => (n <= 30 ? Math.ceil(n / 5) * 5 : n <= 100 ? Math.ceil(n / 10) * 10 : n <= 500 ? Math.ceil(n / 50) * 50 : Math.ceil(n / 100) * 100);

function pathOf(url: string) {
  try {
    return new URL(url).pathname;
  } catch {
    return url;
  }
}

const GUIDE_WORDS = /\b(best|guide|how|vs|versus|choose|choosing|top|review|reviews|worth|tips|ideas)\b/i;

/**
 * Checks the pages actually read. A guide-type phrase only counts as covered by an article about it; a
 * shopping phrase by a home, collection or product page whose title or H1 has every word.
 */
export function coverageFor(term: string, pageType: KeywordIdea["pageType"], pages: PageSnap[]): { coverage: KeywordIdea["coverage"]; by: string | null } {
  const heading = (p: PageSnap) => `${p.title} ${p.h1.join(" ")}`;
  const fits = (p: PageSnap) => {
    if (!containsTerm(heading(p), term)) return false;
    if (pageType === "guide" || pageType === "comparison") return p.kind === "blog" && GUIDE_WORDS.test(heading(p));
    if (pageType === "landing") return p.kind !== "product";
    return p.kind !== "blog";
  };
  const dedicated = pages.find(fits);
  if (dedicated) return { coverage: "covered", by: pathOf(dedicated.url) };
  const mention = pages.find((p) => containsTerm(p.text, term));
  if (mention) return { coverage: "partial", by: pathOf(mention.url) };
  return { coverage: "gap", by: null };
}

interface Seed {
  keyword: string;
  term: string;
  intent: Intent;
  pageType: KeywordIdea["pageType"];
}

function seeds(s: StoreSnapshot, p: StoreProfile): Omit<Seed, "term">[] {
  const out: Omit<Seed, "term">[] = [];
  const [main, second, third] = p.terms;
  if (!main) return out;
  const mainPrices = s.products.filter((x) => containsTerm(`${x.type} ${x.title} ${x.tags.join(" ")}`, main)).map((x) => x.price).filter((n): n is number => n !== null);
  const prices = mainPrices.length ? mainPrices : s.products.map((x) => x.price).filter((n): n is number => n !== null);
  const budget = prices.length ? priceStep(prices.reduce((a, b) => a + b, 0) / prices.length) : null;
  for (const t of p.terms.slice(0, 3)) out.push({ keyword: `best ${t}`, intent: "commercial", pageType: "guide" });
  out.push({ keyword: `buy ${main} online`, intent: "transactional", pageType: "collection" });
  if (second) out.push({ keyword: `${second} online`, intent: "transactional", pageType: "collection" });
  if (budget) out.push({ keyword: `${main} under $${budget}`, intent: "transactional", pageType: "collection" });
  for (const a of p.audience.filter((x) => x !== "gift buyers").slice(0, 2)) out.push({ keyword: `best ${main} for ${a}`, intent: "commercial", pageType: "guide" });
  if (p.audience.includes("gift buyers")) out.push({ keyword: `${main} gift ideas`, intent: "commercial", pageType: "guide" });
  out.push({ keyword: `how to choose ${main}`, intent: "informational", pageType: "guide" });
  if (p.comparison) out.push({ keyword: `${p.comparison[0]} vs ${p.comparison[1]}`, intent: "commercial", pageType: "comparison" });
  else if (third) out.push({ keyword: `${third} buying guide`, intent: "informational", pageType: "guide" });
  if (p.location) {
    const city = p.location.split(",")[0].toLowerCase();
    out.push({ keyword: `${main} ${city}`, intent: "local", pageType: "landing" });
  }
  if (p.audience.includes("teams and offices")) out.push({ keyword: `${main} for office bulk order`, intent: "transactional", pageType: "landing" });
  return out;
}

const OUTLINE: Record<KeywordIdea["pageType"], (core: string, p: StoreProfile) => string[]> = {
  guide: (c, p) => [`What to look for in ${c}`, `${titleCase(c)} for different needs${p.audience[0] ? ` (including ${p.audience[0]})` : ""}`, `Our picks at ${p.name}, with prices`, "Common mistakes to avoid", "FAQ"],
  comparison: () => ["The short answer", "How they differ: taste, use and price", "Which one should you pick?", "Try both"],
  collection: (c, p) => [`Short intro: who these ${c} are for`, "Filters: price, size, type", `Why buy ${c} from ${p.name}`, "Shipping and returns summary", "FAQ"],
  landing: (c, p) => [`${titleCase(c)}${p.location ? ` from ${p.location}` : ""}`, "Who we work with", "How ordering works", "Testimonials", "Contact or quote form"],
  product: () => [],
};

/**
 * The Keyword agent: builds search phrases buyers actually type from the store's own catalog, then checks
 * the pages it read to see which ones the store already answers. No made-up search volumes: those need a
 * paid keyword data API, so priority comes from buying intent and whether the store covers the phrase.
 */
export function planKeywords(s: StoreSnapshot, p: StoreProfile): KeywordIdea[] {
  const seen = new Set<string>();
  const ideas: KeywordIdea[] = [];
  for (const raw of seeds(s, p)) {
    const k = stems(raw.keyword).join(" ");
    if (seen.has(k)) continue;
    seen.add(k);
    const seed: Seed = { ...raw, term: p.terms.find((t) => containsTerm(raw.keyword, t)) ?? coreOf(raw.keyword) };
    const core = seed.term;
    // Landing pages must match the whole phrase ("standing desks office bulk order"), guides and collections the product term.
    const { coverage, by } = coverageFor(seed.pageType === "landing" ? coreOf(raw.keyword) : core, seed.pageType, s.pages);
    const intentWeight = { transactional: 3, commercial: 3, local: 2, informational: 2 }[seed.intent];
    const gapWeight = { gap: 3, partial: 2, covered: 0 }[coverage];
    const total = intentWeight + gapWeight;
    const priority = total >= 5 ? "high" : total >= 4 ? "medium" : "low";
    const pageType = coverage === "covered" && seed.pageType === "collection" ? "collection" : seed.pageType;
    const guide = (pageType === "guide" || pageType === "comparison") && !/guide/.test(seed.keyword);
    const base = titleCase(seed.keyword.replace(/^buy /, "").replace(/ online$/, ""));
    const candidates = [`${base}${guide ? ` (${new Date().getFullYear()} Guide)` : ""} | ${p.name}`, `${base} | ${p.name}`, base];
    const title = candidates.find((t) => t.length <= 60) ?? base;
    const action =
      coverage === "covered"
        ? `Already targeted by ${by}. Keep it, and make sure the title starts with "${titleCase(core)}".`
        : coverage === "partial"
          ? `Mentioned on ${by} but no page is built for it. ${pageType === "collection" ? `Create a collection page for ${core}.` : pageType === "landing" ? `Create a landing page for it and link it from ${by}.` : `Write a ${pageType === "comparison" ? "comparison" : "guide"} page and link it from ${by}.`}`
          : `Nothing on the site targets this yet. ${pageType === "collection" ? `Create a collection page called "${titleCase(core)}".` : pageType === "landing" ? "Create a landing page for it." : `Write a ${pageType === "comparison" ? "comparison article" : "buying guide"} that links to your products.`}`;
    ideas.push({
      keyword: seed.keyword,
      intent: seed.intent,
      coverage,
      coveredBy: by,
      priority,
      action,
      pageType,
      suggestedTitle: title,
      suggestedMeta: `${titleCase(core)}${p.priceMin ? ` from $${p.priceMin}` : ""} at ${p.name}. ${p.location ? `Made in ${p.location}. ` : ""}See our picks and how to choose the right one.`.slice(0, 155),
      outline: OUTLINE[pageType](core, p),
    });
  }
  const order = { high: 0, medium: 1, low: 2 };
  return ideas.sort((a, b) => order[a.priority] - order[b.priority]).slice(0, 16);
}
