import type { Business } from "../types";

export type Env = Record<string, string | undefined>;
export const serperConfigured = (env: Env) => Boolean(env.SERPER_API_KEY);

interface Organic {
  title?: string;
  link?: string;
  snippet?: string;
}

const DIRECTORIES = /(yelp|tripadvisor|facebook|instagram|linkedin|google|yellowpages|wikipedia|reddit|indeed|glassdoor|mapquest|bbb\.org|amazon|etsy|thumbtack|nextdoor)\./i;

/** "Fern & Fig Café | Coffee in Sellwood" -> "Fern & Fig Café". */
export const businessName = (title: string) => title.split(/\s[|–—-]\s|:\s/)[0].trim().slice(0, 80);

/**
 * Finds real businesses through Google results (serper.dev). Directory and social sites are skipped so
 * every lead is the business's own website, where the owner can find its public contact page.
 */
export async function searchBusinesses(queries: string[], location: string, env: Env, f: typeof fetch = fetch): Promise<Business[]> {
  const results = await Promise.all(
    queries.slice(0, 4).map(async (q) => {
      const res = await f("https://google.serper.dev/search", {
        method: "POST",
        headers: { "x-api-key": env.SERPER_API_KEY!, "content-type": "application/json" },
        body: JSON.stringify({ q: location ? `${q} ${location}` : q, num: 10 }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) throw new Error(`serper ${res.status}`);
      const d = (await res.json()) as { organic?: Organic[] };
      return (d.organic ?? []).map((o) => ({ ...o, query: q }));
    }),
  );
  const out: (Business & { query: string })[] = [];
  for (const o of results.flat()) {
    if (!o.link || !o.title || DIRECTORIES.test(o.link)) continue;
    let origin: string;
    try {
      origin = new URL(o.link).origin;
    } catch {
      continue;
    }
    out.push({ id: origin, source: "serper", name: businessName(o.title), url: origin, contactUrl: null, location, snippet: (o.snippet ?? "").slice(0, 400), query: o.query });
  }
  return out;
}
