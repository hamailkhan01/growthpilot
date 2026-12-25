import { wordCount } from "../text";
import type { Check, Post, Product, Sender, StoreProfile } from "../types";
import { budgetsIn, forbidsLinks, forbidsPromotion } from "./buyers";

const SPAM = /\b(buy now|limited time|act fast|act now|don'?t miss|best in the world|100% guaranteed|guaranteed results|click here|dm me|check out my|order today|amazing deal|cheapest)\b|!!+/i;
const FAKE_CUSTOMER = /\b(i (bought|ordered|tried|got) (one|mine|it|this|theirs)|my (wife|husband|friend|sister|brother|mom|dad|partner) (loves|bought|swears)|i'?m (just )?a (happy )?customer|not affiliated)\b/i;
const DISCLOSURE = /\b(i run|i own|i work (at|for)|disclosure|i'?m the (owner|founder)|our (shop|store))\b/i;
const URL_RE = /https?:\/\/\S+|\bwww\.\S+/gi;

const check = (id: string, ok: boolean, message: string): Check => ({ id, ok, message });

/** Every price in a draft must be a real catalog price, or a budget the poster wrote themselves. */
function pricesCheck(text: string, products: Product[], allowed: number[]): Check {
  const known = new Set([...products.map((p) => p.price).filter((n): n is number => n !== null), ...allowed].map((n) => n.toFixed(2)));
  const unknown = budgetsIn(text).filter((n) => !known.has(n.toFixed(2)));
  return check("prices", unknown.length === 0, unknown.length ? `Mentions a price that isn't in the catalog: $${unknown[0]}` : "Every price matches the catalog");
}

/**
 * The Reviewer agent for public replies: checks the rules that keep the store's account trusted and
 * unbanned. Disclosure when the store is mentioned, no posing as a customer, the community's rules
 * on promotion and links, real prices only, no spam phrasing, a sensible length, help before the pitch.
 */
export function reviewReply(text: string, post: Post, profile: StoreProfile, products: Product[]): Check[] {
  const mentions = text.toLowerCase().includes(profile.name.toLowerCase()) || products.some((p) => p.title.length > 6 && text.includes(p.title));
  const links = text.match(URL_RE) ?? [];
  const first = text.split(/(?<=[.!?])\s/)[0] ?? "";
  const n = wordCount(text);
  return [
    check("disclosure", !mentions || DISCLOSURE.test(text), mentions ? (DISCLOSURE.test(text) ? "Says clearly that you run the store" : "Mentions the store without saying you run it") : "Doesn't mention the store"),
    check("no-fake-customer", !FAKE_CUSTOMER.test(text), FAKE_CUSTOMER.test(text) ? "Pretends to be a customer or an outsider" : "Doesn't pose as a customer"),
    check("community-promo", !(mentions && forbidsPromotion(post.rules)), forbidsPromotion(post.rules) ? (mentions ? "This community bans self-promotion, but the reply mentions the store" : "Community bans self-promotion, so the store isn't mentioned") : "Community allows disclosed self-promotion"),
    check("links", links.length === 0 || (!forbidsLinks(post.rules) && !forbidsPromotion(post.rules) && links.length <= 1), links.length ? (forbidsLinks(post.rules) ? "Contains a link, which this community doesn't allow" : `Contains ${links.length} link${links.length > 1 ? "s" : ""}`) : "No links (offers to share one instead)"),
    pricesCheck(text, products, budgetsIn(`${post.title} ${post.body}`)),
    check("spam", !SPAM.test(text), SPAM.test(text) ? `Uses salesy phrasing ("${text.match(SPAM)?.[0]}")` : "No salesy phrasing"),
    check("length", n >= 20 && n <= 170, n < 20 ? `Too short to be helpful (${n} words)` : n > 170 ? `Too long for a forum reply (${n} words)` : `${n} words`),
    check("helpful-first", !first.toLowerCase().includes(profile.name.toLowerCase()), first.toLowerCase().includes(profile.name.toLowerCase()) ? "Opens with the store instead of an answer" : "Answers the question before mentioning the store"),
  ];
}

const PLACEHOLDER = /\[(your|add|insert)[^\]]*\]/i;

/**
 * The Reviewer agent for B2B emails: what CAN-SPAM and good practice require. Honest subject, the
 * sender's real name and postal address, an easy opt-out, no spam phrasing, short enough to read.
 */
export function reviewEmail(subject: string, body: string, sender: Sender, business: { name: string }): Check[] {
  const n = wordCount(body);
  const hasAddress = Boolean(sender.address.trim()) && !PLACEHOLDER.test(sender.address) && body.includes(sender.address.trim());
  const hasName = Boolean(sender.name.trim()) && !PLACEHOLDER.test(sender.name) && body.includes(sender.name.trim());
  return [
    check("subject", subject.length >= 8 && subject.length <= 60 && !/^(re|fwd?):/i.test(subject.trim()) && !/\b[A-Z]{4,}\b/.test(subject), /^(re|fwd?):/i.test(subject.trim()) ? "Subject fakes a reply (Re:/Fwd:)" : subject.length > 60 ? "Subject is over 60 characters" : "Honest subject line"),
    check("sender", hasName, hasName ? "Signed with your real name" : "Add your name in Settings"),
    check("address", hasAddress, hasAddress ? "Includes your business postal address (CAN-SPAM)" : "Add your business postal address in Settings (CAN-SPAM requires it)"),
    (() => {
      const ok = /reply\s+["“]?no["”]?|unsubscribe|won'?t (email|follow up|contact) you again|won'?t follow up/i.test(body);
      return check("opt-out", ok, ok ? "Gives an easy way to opt out" : "Add a line telling them how to opt out");
    })(),
    check("personal", body.includes(business.name), body.includes(business.name) ? `Written for ${business.name}` : "Doesn't name the business"),
    check("spam", !SPAM.test(`${subject} ${body}`), SPAM.test(`${subject} ${body}`) ? "Uses salesy phrasing" : "No salesy phrasing"),
    check("length", n >= 50 && n <= 180, `${n} words`),
    check("no-placeholders", !PLACEHOLDER.test(body), PLACEHOLDER.test(body) ? "Still has a [placeholder] to fill in" : "No placeholders left"),
  ];
}

export const passes = (checks: Check[]) => checks.every((c) => c.ok);
export const failures = (checks: Check[]) => checks.filter((c) => !c.ok).map((c) => c.message);
