/** Splits text into sentences without breaking on "$12.50", "e.g." or "Co.". */
export function splitSentences(text: string): string[] {
  return text
    .replace(/\s+/g, " ")
    .replace(/\b(e\.g|i\.e|Inc|Ltd|Co|St|Dr|Mr|Ms|vs|approx)\./g, "$1<dot>")
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"“])/)
    .map((s) => s.replace(/<dot>/g, ".").trim())
    .filter((s) => s.length > 2);
}

/** Lowercase word tokens; keeps hyphenated words and numbers. */
export const words = (s: string): string[] => s.toLowerCase().replace(/[’']/g, "").match(/[a-z0-9]+(?:-[a-z0-9]+)*/g) ?? [];

export const wordCount = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

export const STOP = new Set(
  "a an and are as at be but by can do does for from get got has have he her his how i if in into is it its just like me my no not of on or our out so than that the their them then there these they this to too up us was we what when where which who why will with you your yours about any all also am been being both each few more most much other some such only own same very s t don should now".split(" "),
);

const singular = (w: string) => (w.length > 3 ? w.replace(/ies$/, "y").replace(/(?<!s)s$/, "") : w);
/** Word stems used for matching ("sweaters" matches "sweater", "pour-over" matches "pour over"). */
export const stems = (s: string) => words(s.replace(/-/g, " ")).filter((w) => !STOP.has(w)).map(singular);

/** True when every stem of `term` appears in `text`. */
export function containsTerm(text: string, term: string): boolean {
  const have = new Set(stems(text));
  const need = stems(term);
  return need.length > 0 && need.every((w) => have.has(w));
}

export const titleCase = (s: string) =>
  s.replace(/\b([a-z])([a-z]*)/g, (m, a: string, b: string, i: number) => (i > 0 && /^(a|an|and|for|of|or|the|to|vs|in|on|with|under)$/.test(m) ? m : a.toUpperCase() + b));

export const money = (n: number, currency = "USD") => {
  const sym = currency === "USD" ? "$" : currency === "GBP" ? "£" : currency === "EUR" ? "€" : `${currency} `;
  return `${sym}${Number.isInteger(n) ? n : n.toFixed(2)}`;
};
