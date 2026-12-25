import { containsTerm, money, stems, wordCount } from "../text";
import type { BuyerLead, Post, Product, StoreProfile } from "../types";

const SIGNALS: [RegExp, number, string][] = [
  [/\blooking for\b/i, 15, "says they're looking for one"],
  [/\brecommend(ation)?s?\b/i, 15, "asks for recommendations"],
  [/\bsuggestions?\b/i, 10, "asks for suggestions"],
  [/\bwhere (can|do|should|to) (i |you |we )?(buy|get|find|look)\b|\bwhere should we look\b/i, 15, "asks where to buy"],
  [/\bany (vendors?|brands?|shops?|stores?)\b|\banyone know\b|\bwhat would you get\b|\bwhich .* (are|is) (actually )?(good|stable|best)\b/i, 10, "asks which one to pick"],
  [/\bbest\b/i, 6, "wants the best option"],
  [/\bgift (for|ideas?)\b|\bpresent for\b|\bget (her|him|them) something\b/i, 10, "is buying a gift"],
  [/\bbudget\b|\bunder \$|\bup to \$|\baround \$|\$\d/i, 10, "has a budget in mind"],
  [/\bneed\b|\bwant\b/i, 5, "has a clear need"],
  [/\bworth it\b/i, 5, "is deciding whether to buy"],
  [/\bvolume pricing|\bfor (a |the )?team\b|\bfor everyone\b/i, 15, "wants to buy in bulk"],
];

const EXCLUDE: [RegExp, string][] = [
  [/^\s*\[?(selling|wts|for sale)\b|\bselling (my|a)\b/i, "Seller post, not a buyer"],
  [/\[promo\]|\bdiscount code\b|\buse code\b|\b\d+% off\b/i, "Promotion by another business"],
];

const PENALTIES: [RegExp, number, string][] = [
  [/\bpattern\b|\bdiy\b|\bmyself\b|\bmake (it|one) (myself|at home)\b/i, -30, "wants to make it themselves"],
  [/\bvet\b|\brash\b|\bred patches\b|\bitch(y|ing)\b|\bdoctor\b/i, -30, "is a health question, not a purchase"],
  [/\bjust venting\b|\bnever buying\b/i, -25, "is venting, not asking"],
  [/\bmy (new )?setup\b/i, -25, "is showing off, not shopping"],
];

const daysSince = (iso: string, now: number) => Math.max(0, (now - new Date(iso).getTime()) / 86_400_000);

/** Budgets the poster mentions: "$20", "under $600", "up to $50". */
export const budgetsIn = (text: string) => [...text.matchAll(/\$\s?(\d{1,5}(?:\.\d{2})?)/g)].map((m) => Number(m[1]));

/** Words that say nothing about what a product is, so they can't make a match on their own. */
const GENERIC_STEMS = new Set(["gift", "set", "small", "new", "matching", "monthly", "hand", "pro", "dual", "sale", "bundle", "best", "one", "under", "fresh", "soft", "warm", "light", "easy", "free", "handmade", "breed"]);
const meaningful = (list: string[]) => list.filter((w) => w.length > 2 && !GENERIC_STEMS.has(w));

/** Products that match what the poster wants, cheapest-fitting first and within budget when one is given. */
export function matchProducts(post: Post, products: Product[]): Product[] {
  const text = `${post.title} ${post.body}`;
  const postStems = new Set(stems(text));
  const budgets = budgetsIn(text);
  const budget = budgets.length ? Math.max(...budgets) : null;
  const ranked = products
    .map((p) => {
      const own = meaningful(stems(`${p.title} ${p.type}`));
      const hits = new Set(own.filter((w) => postStems.has(w)));
      const typeHit = p.type && containsTerm(text, p.type) ? 3 : 0;
      const tagHits = p.tags.filter((t) => meaningful(stems(t)).length && containsTerm(text, t)).length * 2;
      return { p, score: hits.size ? hits.size + typeHit + tagHits : 0 };
    })
    .filter((x) => x.score >= 2 && (budget === null || x.p.price === null || x.p.price <= budget * 1.1))
    .sort((a, b) => b.score - a.score || (a.p.price ?? 0) - (b.p.price ?? 0));
  return ranked.slice(0, 2).map((x) => x.p);
}

/**
 * The Buyer-intent agent: explainable 0–100 score for how likely a public post is someone ready to buy
 * what this store sells. Relevance is required; sellers and promotions are excluded outright.
 */
export function scorePost(post: Post, profile: StoreProfile, products: Product[], now = Date.now()): Omit<BuyerLead, "draft"> {
  const text = `${post.title} ${post.body}`;
  const reasons: string[] = [];
  const base = { post, matchedTerms: [] as string[], suggestedProducts: [] as BuyerLead["suggestedProducts"] };
  for (const [re, why] of EXCLUDE) if (re.test(text)) return { ...base, score: 0, tier: "cold", reasons: [why], skipReason: why };

  const full = profile.terms.filter((t) => containsTerm(text, t));
  const heads = profile.terms.filter((t) => !full.includes(t) && stems(t).slice(-1).some((h) => stems(text).includes(h)));
  const matches = matchProducts(post, products);
  let score = 0;
  if (full.length) {
    score += 40;
    reasons.push(`Mentions ${full.slice(0, 2).map((t) => `"${t}"`).join(" and ")}`);
  } else if (heads.length || matches.length) {
    score += 25;
    reasons.push(matches.length ? `Matches your ${matches[0].title}` : `Related to ${heads[0]}`);
  } else {
    return { ...base, score: 0, tier: "cold", reasons: ["Not about anything this store sells"], skipReason: "Not relevant" };
  }

  let signal = 0;
  for (const [re, pts, why] of SIGNALS) {
    if (re.test(text) && signal < 45) {
      signal += pts;
      reasons.push(`Buying signal: ${why}`);
    }
  }
  score += Math.min(45, signal);
  if (/\?\s*$/.test(post.title)) score += 5;

  const budgets = budgetsIn(text);
  if (budgets.length && profile.priceMin !== null) {
    const top = Math.max(...budgets);
    const fitting = matches.filter((p) => p.price !== null && p.price <= top * 1.1);
    if (fitting.length) {
      score += 10;
      reasons.push(`Budget ${money(top)} fits your ${fitting[0].title} (${money(fitting[0].price!, fitting[0].currency)})`);
    } else if (top < profile.priceMin * 0.7) {
      score -= 15;
      reasons.push(`Budget ${money(top)} is below your prices`);
    }
  }

  const age = daysSince(post.createdAt, now);
  if (age <= 2) {
    score += 10;
    reasons.push("Posted in the last 2 days, so a reply will still be seen");
  } else if (age <= 7) score += 5;
  else if (age > 21) {
    score -= 10;
    reasons.push("Older than 3 weeks");
  }
  if (post.comments > 25) {
    score -= 8;
    reasons.push(`Already has ${post.comments} replies`);
  }
  for (const [re, pts, why] of PENALTIES) {
    if (re.test(text)) {
      score += pts;
      reasons.push(`Lower intent: ${why}`);
    }
  }
  score = Math.max(0, Math.min(100, Math.round(score)));
  const tier = score >= 70 ? "hot" : score >= 45 ? "warm" : "cold";
  return {
    ...base,
    matchedTerms: [...full, ...heads],
    suggestedProducts: matches.map((p) => ({ title: p.title, price: p.price, url: p.url })),
    score,
    tier,
    reasons,
    skipReason: tier === "cold" ? "Low buying intent" : null,
  };
}

/** True when the community's rules forbid businesses promoting themselves. */
export const forbidsPromotion = (rules?: string) =>
  Boolean(
    rules &&
      (/\bno (self[- ]?promo(tion)?|advertising|advertisements|promotions?|ads|business(es)? promoting)\b/i.test(rules) ||
        /\b(self[- ]?promotion|advertising|promotion) (of any kind )?(is )?(not allowed|prohibited|banned|forbidden)\b/i.test(rules)),
  );
export const forbidsLinks = (rules?: string) => Boolean(rules && /\b(no|don'?t post) links?\b|\bno links\b|don'?t post links/i.test(rules));

/** Advice sentences from the store's own pages that are most relevant to this post. */
export function relevantTips(post: Post, profile: StoreProfile, max = 2): string[] {
  const postStems = new Set(stems(`${post.title} ${post.body}`));
  return profile.tips
    .map((t) => ({ t, hits: stems(t).filter((w) => w.length > 3 && postStems.has(w)).length }))
    .filter((x) => x.hits >= 1)
    .sort((a, b) => b.hits - a.hits)
    .slice(0, max)
    .map((x) => x.t);
}

const firstSentence = (s: string) => (s.match(/^.*?[.!?](\s|$)/)?.[0] ?? s).trim();
const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/**
 * Rule-based reply writer (used without an AI key, and as the safe fallback). Helpful first, using advice
 * from the store's own pages; the store is mentioned once, with a clear disclosure, and only when the
 * community allows it. It never pretends to be a customer and never adds links.
 */
export function writeReplyRules(lead: Omit<BuyerLead, "draft">, profile: StoreProfile, products: Product[]): { text: string; mentionsStore: boolean } {
  const tips = relevantTips(lead.post, profile);
  const product = products.find((p) => p.title === lead.suggestedProducts[0]?.title);
  const noPromo = forbidsPromotion(lead.post.rules);
  const parts: string[] = [];
  const topic = lead.matchedTerms[0] ?? (product ? product.type.toLowerCase() || "one" : "one");
  // Vary the opener so several replies from one account don't read like a template.
  const variant = [...lead.post.id].reduce((a, c) => a + c.charCodeAt(0), 0) % 3;
  const opener = tips.length > 1 ? ["A couple of things help when choosing " + topic + ":", "Two tips for " + topic + ":", "Some things worth knowing about " + topic + ":"][variant] : ["One thing helps when choosing " + topic + ":", "A tip for " + topic + ":", "Worth knowing about " + topic + ":"][variant];
  if (tips.length) parts.push(`${opener} ${tips.join(" ")}`);
  else parts.push(`It's worth deciding what matters most first (fit, price or how you'll use it), because that narrows the choice down a lot. If you share that here, people can give you much better picks.`);
  let mentionsStore = false;
  if (product && !noPromo) {
    const why = firstSentence(product.description);
    const price = product.price !== null ? ` (${money(product.price, product.currency)})` : "";
    const bulk = profile.bulkPricing && lead.reasons.some((r) => /bulk/.test(r)) ? " We also do volume pricing for teams." : "";
    const detail = why && wordCount(why) > 4 ? `: ${lowerFirst(why)}${/[.!?]$/.test(why) ? "" : "."}` : ".";
    parts.push(`Full disclosure: I run ${profile.name}, so I'm biased. Our ${product.title}${price} might suit you${detail}${bulk} Happy to share a link if you'd like, and the tips above apply whatever you buy.`);
    mentionsStore = true;
  } else if (!noPromo && !product) {
    parts.push(`(I run ${profile.name}, so I'm biased, but happy to answer questions either way.)`);
    mentionsStore = true;
  } else {
    parts.push("Hope that helps!");
  }
  return { text: parts.join("\n\n"), mentionsStore };
}
