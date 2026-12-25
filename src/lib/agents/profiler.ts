import { splitSentences, stems, STOP, words } from "../text";
import type { StoreProfile, StoreSnapshot } from "../types";

const GENERIC = new Set(["accessories", "accessory", "other", "misc", "default", "all", "new", "sale", "gift", "gifts", "featured", "bestseller", "bestsellers", "products", "product", "shop", "home", "set", "bundle", "matching", "collection"]);
const IMPERATIVE = /^(use|grind|measure|store|choose|look for|alternate|set|put|keep|avoid|try|start|make sure|check|wash|pick|buy|add|drink|brew|let|cover|leave)\b/i;

const singular = (t: string) => (t.length > 3 ? t.replace(/ies$/, "y").replace(/(?<!s)s$/, "") : t);
const key = (t: string) => t.split(" ").map(singular).join(" ");

const AUDIENCE_WORDS = new Set(["small", "breed", "breeds", "kids", "men", "women", "mens", "womens", "unisex", "beginners", "teams", "everyone"]);

/** Big stores fill tags with internal codes ("allbirds::hue => blue", "01/27 RESTOCK", "FINAL SALE"); those are never search terms. */
export const isMachineTag = (t: string) => /[:=>@#/|_]|\d/.test(t) || t.length > 30 || t.split(/\s+/).length > 3 || (t === t.toUpperCase() && /[A-Z]/.test(t));

/** "Men's Wool Cruiser Slip On - Shadow Blue (Natural White Sole)" -> "wool cruiser slip-on". */
const cleanTitle = (t: string) =>
  t
    .replace(/\(.*?\)/g, " ")
    .replace(/\s[–—-]\s.*$/, "")
    .replace(/\b(men|women|kid|girl|boy|unisex)['’]?s?\b/gi, " ")
    .replace(/\bslip[ -]on\b/gi, "slip-on")
    .replace(/\s+/g, " ")
    .trim();

const AUDIENCES: [RegExp, string][] = [
  [/\bsmall (dogs?|breeds?)\b|chihuahua|dachshund/i, "small dogs"],
  [/greyhound|whippet|lurcher|thin-coated/i, "greyhounds and whippets"],
  [/\bteams?\b|\boffices?\b(?! chair)|office orders/i, "teams and offices"],
  [/home office|working from home|remote work/i, "home offices"],
  [/beginners?|just getting into|new to/i, "beginners"],
  [/\bgifts?\b/i, "gift buyers"],
  [/\bespresso\b/i, "espresso drinkers"],
  [/\bpour.over\b/i, "pour-over fans"],
];

function phrases(text: string, max = 3): string[] {
  const w = words(text);
  const out: string[] = [];
  for (let n = 1; n <= max; n++) {
    for (let i = 0; i + n <= w.length; i++) {
      const gram = w.slice(i, i + n);
      if (STOP.has(gram[0]) || STOP.has(gram[gram.length - 1]) || gram.some((g) => /^\d/.test(g))) continue;
      out.push(gram.join(" "));
    }
  }
  return out;
}

/**
 * The Profiler agent: works out what the store sells (search terms shoppers would use), who for,
 * where, at what prices, plus advice sentences from its own pages that replies can draw on.
 */
export function profileStore(s: StoreSnapshot): StoreProfile {
  const cleanTags = (p: { tags: string[] }) => p.tags.filter((t) => !isMachineTag(t));
  const catalogWords = new Set(s.products.flatMap((p) => words(`${p.type} ${cleanTags(p).join(" ")}`)));
  // Brand words ("Lumen", "Kettle") never make search terms, unless the catalog itself uses them ("desk").
  const brand = new Set(words(s.name).filter((w) => !catalogWords.has(w)));
  const score = new Map<string, { term: string; score: number; from: "type" | "tag" | "title" | "home" }>();
  const bump = (term: string, by: number, from: "type" | "tag" | "title" | "home") => {
    const t = term.toLowerCase().replace(/[-–]/g, " ").replace(/\s+/g, " ").trim();
    const parts = t.split(" ");
    if (t.length < 3 || GENERIC.has(t) || parts.some((x) => brand.has(x)) || parts.every((x) => STOP.has(x)) || parts.some((x) => AUDIENCE_WORDS.has(x))) return;
    if (parts.length === 1 && from !== "type") return;
    const k = key(t);
    const cur = score.get(k);
    // Prefer the plural, more natural form for display ("dog sweaters" over "dog sweater").
    const display = cur && cur.term.endsWith("s") && !t.endsWith("s") ? cur.term : t;
    const rank = (f: string) => ["type", "tag", "title", "home"].indexOf(f);
    score.set(k, { term: display, score: (cur?.score ?? 0) + by, from: cur && rank(cur.from) < rank(from) ? cur.from : from });
  };

  for (const p of s.products) {
    if (p.type) bump(p.type, 3, "type");
    for (const tag of cleanTags(p)) bump(tag, 1.5, "tag");
  }
  const titleGrams = new Map<string, number>();
  for (const p of s.products) for (const g of new Set(phrases(cleanTitle(p.title), 3).filter((g) => g.includes(" ")))) titleGrams.set(g, (titleGrams.get(g) ?? 0) + 1);
  // Prefer whole product phrases: drop "merino blend" when "merino blend sweatshirt" is almost as common.
  for (const [g, n] of titleGrams) {
    if (n < 2) continue;
    const longer = [...titleGrams].some(([h, m]) => h !== g && ` ${h} `.includes(` ${g} `) && m >= n * 0.75);
    if (!longer) bump(g, n, "title");
  }
  const home = s.pages.find((p) => p.kind === "home");
  const productWords = new Set(s.products.flatMap((p) => words(`${p.type} ${cleanTitle(p.title)} ${cleanTags(p).join(" ")}`).map(singular)));
  if (home) {
    for (const segment of [home.title, home.metaDescription, ...home.h1, ...home.h2].join(" | ").split(/[|&,.;:!?()]|\s[–—-]\s/)) {
      // Only whole noun phrases that end in a catalog word: "ergonomic accessories", not "electric standing".
      const w = words(segment);
      for (let n = 2; n <= 3; n++) {
        for (let i = 0; i + n <= w.length; i++) {
          const gram = w.slice(i, i + n);
          const last = singular(gram[n - 1]);
          const next = w[i + n];
          if (STOP.has(gram[0]) || gram.some((g) => STOP.has(g) || /^\d/.test(g))) continue;
          if (!productWords.has(last) || /(ing|ic|al)$/.test(last) || (next && productWords.has(singular(next)))) continue;
          bump(gram.join(" "), 0.6, "home");
        }
      }
    }
  }

  // Anchor: the noun most of the catalog shares ("coffee", "dog"), used to complete attribute terms like "single origin".
  const counts = new Map<string, number>();
  for (const p of s.products) for (const w of new Set(words(`${p.type} ${cleanTitle(p.title)}`).filter((w) => !STOP.has(w) && w.length > 2 && !brand.has(w)))) counts.set(w, (counts.get(w) ?? 0) + 1);
  const anchorEntry = [...counts.entries()].filter(([w]) => !/(ing|ed|al|ic|ful|ous|ive|less|able)$/.test(w)).sort((a, b) => b[1] - a[1])[0];
  const anchor = anchorEntry && anchorEntry[1] >= Math.max(3, s.products.length * 0.35) ? anchorEntry[0] : null;

  // When the anchor is a whole category on its own ("Shoes"), appending it would produce "merino sweatshirt shoes".
  const anchorIsCategory = anchor !== null && s.products.some((p) => p.type && singular(p.type.toLowerCase()) === singular(anchor));
  const ranked = [...score.values()].sort((a, b) => b.score - a.score);
  const coreKey = (t: string) => key(t).split(" ").filter((w) => !anchor || w !== singular(anchor)).join(" ");
  const terms: string[] = [];
  for (const { term: t, from } of ranked) {
    const hasAnchor = !anchor || anchorIsCategory || stems(t).includes(singular(anchor));
    // Categories read naturally with the anchor first ("coffee subscription"), attributes with it last ("single origin coffee").
    const full = hasAnchor || from === "title" || from === "home" ? t : from === "type" ? `${anchor} ${t}` : `${t} ${anchor}`;
    // Skip duplicates and near-duplicates, comparing the words that remain once the shared anchor is removed.
    const c = coreKey(full);
    if (terms.some((x) => key(x) === key(full) || (c && coreKey(x) && (coreKey(x).includes(c) || c.includes(coreKey(x)))))) continue;
    terms.push(full);
    if (terms.length === 6) break;
  }

  // Variants that share a head word but not the anchor ("light roast" / "medium roast") make natural comparisons.
  const variantCounts = new Map<string, number>();
  for (const p of s.products) for (const t of [...p.tags, p.type]) {
    const v = t.toLowerCase().replace(/-/g, " ").trim();
    if (v.split(" ").length === 2) variantCounts.set(v, (variantCounts.get(v) ?? 0) + 1);
  }
  const variants = [...variantCounts.entries()].sort((a, b) => b[1] - a[1]).map(([v]) => v);
  let comparison: [string, string] | null = null;
  for (const a of variants) {
    const b = variants.find((x) => x !== a && x.split(" ")[1] === a.split(" ")[1] && (!anchor || singular(a.split(" ")[1]) !== singular(anchor)));
    if (b) {
      comparison = [a, b];
      break;
    }
  }

  const allText = [...s.pages.map((p) => p.text), ...s.products.map((p) => `${p.title}. ${p.description}`)].join(" ");
  // Audience comes from what the store says about its products, not from menus and footers ("Corporate orders", "New to us?").
  const aboutProducts = [home?.title, home?.metaDescription, ...(home?.h1 ?? []), ...s.products.map((p) => `${p.title}. ${p.type}. ${cleanTags(p).join(". ")}. ${p.description}`)].join(" ");
  const audience = AUDIENCES.filter(([re]) => re.test(aboutProducts)).map(([, a]) => a).slice(0, 4);
  const loc = (home?.text ?? allText).match(/\bin ([A-Z][a-z]+(?: [A-Z][a-z]+)?), ([A-Z][a-z]+(?: [A-Z][a-z]+)?)/);
  const prices = s.products.map((p) => p.price).filter((n): n is number => n !== null);
  const lines = [...s.pages.flatMap((p) => p.text.split("\n")), ...s.products.map((p) => p.description)];
  const tipCandidates = [...new Set(lines.flatMap((l) => splitSentences(l)).map((x) => x.trim()).filter((x) => x.length >= 30 && x.length <= 220 && (IMPERATIVE.test(x) || /\bshould\b|\bmake sure\b|\bshine in\b|\blose heat\b|\bwork well\b/i.test(x))))].slice(0, 20);
  // Drop near-duplicates ("Light roasts shine in pour-over, ..." twice from two pages).
  const tips: string[] = [];
  for (const t of tipCandidates) {
    const head = words(t).slice(0, 4).join(" ");
    if (!tips.some((x) => words(x).slice(0, 4).join(" ") === head)) tips.push(t);
  }

  return {
    name: s.name,
    platform: s.platform,
    terms,
    categories: [...new Set(s.products.map((p) => p.type).filter((t) => t && !GENERIC.has(t.toLowerCase())))].slice(0, 6),
    audience,
    location: loc ? `${loc[1]}, ${loc[2]}` : null,
    priceMin: prices.length ? Math.min(...prices) : null,
    priceMax: prices.length ? Math.max(...prices) : null,
    currency: s.products[0]?.currency ?? "USD",
    productCount: s.products.length,
    tips: tips.slice(0, 14),
    comparison,
    bulkPricing: /\bvolume pricing\b|\bbulk (orders?|pricing)\b|\bwholesale\b|\bteams? of \d+/i.test(allText),
  };
} 