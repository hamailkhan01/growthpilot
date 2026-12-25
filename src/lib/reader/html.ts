import type { PageSnap } from "../types";

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", hellip: "…", deg: "°", copy: "©", reg: "®", trade: "™" };

export function decode(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const code = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

export const clean = (s: string) => decode(s.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();

function attr(tag: string, name: string): string | null {
  const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"));
  return m ? decode(m[2] ?? m[3] ?? m[4] ?? "") : null;
}

function metaContent(html: string, key: string): string {
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    const n = (attr(tag, "name") ?? attr(tag, "property") ?? "").toLowerCase();
    if (n === key) return (attr(tag, "content") ?? "").trim();
  }
  return "";
}

function blocks(html: string, tag: string): string[] {
  return [...html.matchAll(new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`, "gi"))].map((m) => clean(m[1])).filter(Boolean);
}

/** JSON-LD blocks, flattened (handles arrays and @graph). */
export function jsonLd(html: string): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = [];
  for (const m of html.matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const data = JSON.parse(m[1].trim());
      const stack = Array.isArray(data) ? [...data] : [data];
      while (stack.length) {
        const item = stack.shift();
        if (!item || typeof item !== "object") continue;
        const graph = (item as { "@graph"?: unknown })["@graph"];
        if (Array.isArray(graph)) stack.push(...graph);
        out.push(item as Record<string, unknown>);
      }
    } catch {
      // Invalid JSON-LD is reported by the auditor as missing structured data.
    }
  }
  return out;
}

const typesOf = (items: Record<string, unknown>[]) =>
  [...new Set(items.flatMap((i) => (Array.isArray(i["@type"]) ? i["@type"] : [i["@type"]])).filter((t): t is string => typeof t === "string"))];

/** Visible text, one line per block element, so headings and buttons never run into sentences. */
export function visibleText(html: string): string {
  const body = html.match(/<body\b[^>]*>([\s\S]*)<\/body>/i)?.[1] ?? html;
  const flat = body
    .replace(/<(script|style|noscript|svg|template|iframe)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<\/?(br|p|div|li|ul|ol|h[1-6]|tr|td|section|article|header|footer|nav|main|form|button|label|blockquote|figure|figcaption|a)\b[^>]*>/gi, "\n")
    .replace(/<[^>]*>/g, " ");
  return decode(flat)
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}

/** Reads the SEO-relevant parts of a page with plain string parsing (no DOM needed on the server). */
export function parsePage(html: string, url: string, kind: PageSnap["kind"], status: number, loadMs: number): PageSnap {
  const base = new URL(url);
  const head = html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1] ?? html;
  const imgs = html.match(/<img\b[^>]*>/gi) ?? [];
  const links = new Set<string>();
  for (const tag of html.match(/<a\b[^>]*>/gi) ?? []) {
    const href = attr(tag, "href");
    if (!href || href.startsWith("#") || /^(mailto|tel|javascript):/i.test(href)) continue;
    try {
      const u = new URL(href, base);
      if (u.hostname === base.hostname) links.add(u.origin + u.pathname);
    } catch {
      // ignore malformed links
    }
  }
  const robots = metaContent(head, "robots").toLowerCase();
  const text = visibleText(html);
  const canonicalTag = (html.match(/<link\b[^>]*>/gi) ?? []).find((t) => (attr(t, "rel") ?? "").toLowerCase() === "canonical");
  return {
    url,
    kind,
    status,
    loadMs,
    htmlBytes: new TextEncoder().encode(html).length,
    title: clean(head.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? ""),
    metaDescription: metaContent(head, "description"),
    h1: blocks(html, "h1"),
    h2: blocks(html, "h2"),
    text: text.slice(0, 20_000),
    wordCount: text ? text.split(/\s+/).filter(Boolean).length : 0,
    images: imgs.length,
    imagesMissingAlt: imgs.filter((t) => !(attr(t, "alt") ?? "").trim()).length,
    internalLinks: [...links],
    canonical: canonicalTag ? attr(canonicalTag, "href") ?? "" : "",
    ogImage: metaContent(head, "og:image"),
    hasViewport: /<meta\b[^>]*name\s*=\s*["']viewport["']/i.test(head),
    lang: html.match(/<html\b[^>]*\slang\s*=\s*["']?([a-z-]+)/i)?.[1] ?? "",
    noindex: robots.includes("noindex"),
    structuredData: typesOf(jsonLd(html)),
    hasEmailCapture: /<input\b[^>]*type\s*=\s*["']?email/i.test(html),
  };
}

export const storeNameFrom = (html: string, host: string): string => {
  const og = metaContent(html, "og:site_name");
  if (og) return og;
  const title = clean(html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "");
  const parts = title.split(/\s[|–—-]\s/).map((p) => p.trim()).filter(Boolean);
  const generic = /^(home|homepage|welcome|shop|store|official site)$/i;
  const named = parts.filter((p) => !generic.test(p));
  if (named.length) return named.sort((a, b) => a.length - b.length)[0];
  const label = host.replace(/^www\./, "").split(".")[0];
  return label.charAt(0).toUpperCase() + label.slice(1);
};
