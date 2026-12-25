import { containsTerm, stems } from "../text";
import type { Business, PartnerLead, Sender, StoreProfile } from "../types";

export interface PartnerType {
  key: string;
  label: string;
  query: string;
  angle: string;
  ask: string;
  subject: (b: string) => string;
}

/** Who could stock, resell or bulk-buy what the store sells, by vertical. */
const TYPES: { when: RegExp; types: PartnerType[] }[] = [
  {
    when: /coffee|espresso|tea\b|roast/i,
    types: [
      { key: "cafe", label: "independent cafés", query: "independent cafe", angle: "we'd be glad to offer wholesale pricing for cafés", ask: "Would you be open to trying a free sample bag as a guest coffee?", subject: (b) => `Guest coffee for ${b}?` },
      { key: "office", label: "offices with growing teams", query: "office team", angle: "we can set up a regular office coffee delivery for teams", ask: "Would a free sample for the team be useful?", subject: (b) => `Fresh coffee for the ${b} team` },
      { key: "gift", label: "gift box companies", query: "corporate gift boxes local makers", angle: "we'd love to be one of the makers in your gift boxes", ask: "Would you like samples for your next gift box?", subject: (b) => `Coffee for ${b} gift boxes` },
      { key: "coworking", label: "coworking spaces", query: "coworking space", angle: "we can set up a regular coffee delivery for your members", ask: "Could I send a free bag for your members to try?", subject: (b) => `Coffee for ${b} members` },
    ],
  },
  {
    when: /dog|cat|pet|puppy/i,
    types: [
      { key: "boutique", label: "independent pet boutiques", query: "independent pet boutique", angle: "we'd be glad to offer wholesale pricing to independent shops", ask: "Would you be open to looking at our wholesale line sheet?", subject: (b) => `Handmade dog clothing for ${b}` },
      { key: "groomer", label: "dog groomers", query: "dog groomer small dogs", angle: "we think a small display could suit your clients, especially after a winter clip", ask: "Would a small display on consignment be worth trying?", subject: (b) => `A small retail idea for ${b}` },
      { key: "daycare", label: "dog daycares", query: "dog daycare", angle: "we think a few pieces at reception could suit owners whose dogs feel the cold", ask: "Would you be open to stocking a few pieces at reception?", subject: (b) => `Warm dog clothing for ${b}` },
    ],
  },
  {
    when: /desk|office|ergonomic|chair|monitor/i,
    types: [
      { key: "coworking", label: "coworking spaces", query: "coworking space opening", angle: "we'd be glad to quote volume pricing for office orders", ask: "Would a quote for your new desks be helpful?", subject: (b) => `Standing desks for ${b}` },
      { key: "startup", label: "growing companies", query: "startup hiring new office", angle: "we'd be glad to quote volume pricing for growing teams", ask: "Would a quote for your new hires' desks be useful?", subject: (b) => `Desks for the growing ${b} team` },
      { key: "designer", label: "office interior designers", query: "commercial interior designer office", angle: "we'd be glad to offer trade pricing to designers", ask: "Would our trade price list be useful for your next fit-out?", subject: (b) => `Trade pricing for ${b}` },
      { key: "clinic", label: "physio and ergonomics clinics", query: "physiotherapy ergonomics desk workers", angle: "we'd like to offer your patients a discount on our products", ask: "Would a referral partnership interest you?", subject: (b) => `A referral idea for ${b}` },
    ],
  },
];

const FALLBACK: PartnerType[] = [
  { key: "boutique", label: "local boutiques", query: "independent boutique", angle: "we'd be glad to offer wholesale pricing to independent shops", ask: "Would you be open to looking at our wholesale line sheet?", subject: (b) => `Wholesale idea for ${b}` },
  { key: "gift", label: "corporate gifting companies", query: "corporate gifting company", angle: "we'd love to be one of the makers in your gift boxes", ask: "Would samples for your next gift box be useful?", subject: (b) => `Products for ${b} gift boxes` },
];

export function partnerTypes(p: StoreProfile): PartnerType[] {
  const text = [...p.terms, ...p.categories].join(" ");
  return TYPES.find((t) => t.when.test(text))?.types ?? FALLBACK;
}

const SUPPLIERS = "Says they work with or are looking for suppliers";
const GROWING = "Growing (hiring, opening or just raised money)";
const POSITIVE: [RegExp, number, string][] = [
  [/\bindependent\b|\bfamily\b|\bsmall (makers?|roasters?)\b|\blocal(ly)?\b/i, 10, "Independent or local business"],
  [/\blooking for\b|\bpartners?\b|\bwe work with\b|\bguest\b|\bstock\b|\bsource\b/i, 15, SUPPLIERS],
  [/\bhiring\b|\braised\b|\bgrowing\b|\bopening\b|\bnew (location|office)\b|\bsecond location\b/i, 12, GROWING],
  [/\bteam of \d+|\b\d+ (people|members|desks|dogs)/i, 8, "Big enough to order in volume"],
];
const NEGATIVE: [RegExp, number, string][] = [[/\bfranchise\b|\bchain\b|\bnationwide\b|\bbig-box\b|\b\d{3,} (stores|locations)\b/i, -35, "Large chain: buys centrally, unlikely to reply"]];

/** The Partner agent's fit score: business type, distance, and buying signals in their own description. */
export function scoreBusiness(b: Business & { type?: string }, type: PartnerType, profile: StoreProfile): Omit<PartnerLead, "draft"> {
  let score = 45;
  const reasons = [`Fits as one of your ${type.label}`];
  const [city, region] = (profile.location ?? "").split(",").map((x) => x.trim().toLowerCase());
  const loc = b.location.toLowerCase();
  if (city && loc.includes(city)) {
    score += 20;
    reasons.push(`Same city (${b.location})`);
  } else if (region && loc.includes(region)) {
    score += 10;
    reasons.push(`Same state or region (${b.location})`);
  }
  for (const [re, pts, why] of [...POSITIVE, ...NEGATIVE]) {
    if (re.test(b.snippet)) {
      score += pts;
      reasons.push(why);
    }
  }
  if (profile.terms.some((t) => containsTerm(b.snippet, t))) {
    score += 8;
    reasons.push("Already sells or uses products like yours");
  }
  return { business: b, partnerType: type.label, score: Math.max(0, Math.min(100, score)), reasons };
}

/** Rule-based B2B email (no AI key needed). Specific, honest, short, with the sender's details and an opt-out. */
export function writeEmailRules(lead: Omit<PartnerLead, "draft">, type: PartnerType, profile: StoreProfile, sender: Sender, storeUrl: string): { subject: string; body: string } {
  const b = lead.business;
  const city = b.location.split(",")[0];
  const what = profile.terms.slice(0, 2).join(" and ") || "our products";
  const from = profile.location ? ` in ${profile.location}` : "";
  const local = profile.location && b.location.toLowerCase().includes(profile.location.split(",")[0].toLowerCase()) ? " We're local too." : "";
  // Hooks come only from signals found in the business's own description (reasons after the first).
  const signals = lead.reasons.slice(1);
  const hook = signals.includes(GROWING)
    ? `Congratulations on the growth at ${b.name}.`
    : signals.includes(SUPPLIERS)
      ? `I read that ${b.name} works with outside suppliers and makers, so I thought I'd reach out.`
      : `I came across ${b.name} while looking for ${type.label} in ${city}.`;
  const name = sender.name.trim() || "[Your name]";
  const address = sender.address.trim() || "[Your business address]";
  const body = `Hi ${b.name} team,

${hook} I'm ${name.split(" ")[0]} from ${sender.storeName || profile.name}${from}. We sell ${what}, and ${type.angle}.${local}

${type.ask}

Thanks,
${name}
${sender.storeName || profile.name} · ${storeUrl}
${address}

If this isn't relevant, just reply "no" and I won't follow up.`;
  return { subject: type.subject(b.name).slice(0, 60), body };
}

/** Typo-tolerant de-duplication of businesses returned by several searches. */
export function dedupeBusinesses<T extends Business>(list: T[]): T[] {
  const seen = new Set<string>();
  return list.filter((b) => {
    let host = b.url;
    try {
      host = new URL(b.url).hostname.replace(/^www\./, "");
    } catch {
      // keep raw
    }
    const k = host || stems(b.name).join(" ");
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
