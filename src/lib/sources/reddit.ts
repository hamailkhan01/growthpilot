import type { Post } from "../types";

export type Env = Record<string, string | undefined>;

export const redditConfigured = (env: Env) => Boolean(env.REDDIT_CLIENT_ID && env.REDDIT_CLIENT_SECRET);
const userAgent = (env: Env) => `web:growthpilot:1.0 (by /u/${env.REDDIT_USERNAME || "growthpilot"})`;

let cached: { token: string; expires: number } | null = null;

/** App-only OAuth (client credentials). Read-only access to public posts; nothing is ever posted. */
export async function redditToken(env: Env, f: typeof fetch = fetch, now = Date.now()): Promise<string> {
  if (cached && cached.expires > now + 60_000) return cached.token;
  const auth = Buffer.from(`${env.REDDIT_CLIENT_ID}:${env.REDDIT_CLIENT_SECRET}`).toString("base64");
  const res = await f("https://www.reddit.com/api/v1/access_token", {
    method: "POST",
    headers: { authorization: `Basic ${auth}`, "content-type": "application/x-www-form-urlencoded", "user-agent": userAgent(env) },
    body: "grant_type=client_credentials",
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`reddit auth ${res.status}`);
  const d = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!d.access_token) throw new Error("reddit auth: no token");
  cached = { token: d.access_token, expires: now + (d.expires_in ?? 3600) * 1000 };
  return d.access_token;
}

export const resetRedditToken = () => {
  cached = null;
};

interface RedditChild {
  data: { id: string; subreddit_name_prefixed: string; title: string; selftext?: string; permalink: string; created_utc: number; num_comments: number; over_18?: boolean; locked?: boolean; archived?: boolean };
}

/** Builds Reddit search queries from the store's terms: buying-language phrases around each term. */
export function redditQueries(terms: string[]): string[] {
  return terms.slice(0, 3).map((t) => `"${t}" (recommend OR recommendation OR "looking for" OR suggestions OR "where to buy" OR "worth it")`);
}

/** Searches public posts from the last month. Locked, archived and NSFW threads are dropped (you can't or shouldn't reply). */
export async function searchReddit(terms: string[], env: Env, f: typeof fetch = fetch): Promise<Post[]> {
  const token = await redditToken(env, f);
  const headers = { authorization: `Bearer ${token}`, "user-agent": userAgent(env) };
  const results = await Promise.all(
    redditQueries(terms).map(async (q) => {
      const url = `https://oauth.reddit.com/search?${new URLSearchParams({ q, sort: "new", t: "month", limit: "25", type: "link", raw_json: "1" })}`;
      const res = await f(url, { headers, signal: AbortSignal.timeout(10_000) });
      if (!res.ok) throw new Error(`reddit search ${res.status}`);
      const d = (await res.json()) as { data?: { children?: RedditChild[] } };
      return d.data?.children ?? [];
    }),
  );
  const seen = new Set<string>();
  const posts: Post[] = [];
  for (const c of results.flat()) {
    const p = c.data;
    if (seen.has(p.id) || p.over_18 || p.locked || p.archived) continue;
    seen.add(p.id);
    posts.push({ id: p.id, source: "reddit", community: p.subreddit_name_prefixed, title: p.title, body: (p.selftext ?? "").slice(0, 2000), url: `https://www.reddit.com${p.permalink}`, createdAt: new Date(p.created_utc * 1000).toISOString(), comments: p.num_comments });
  }
  return posts;
}

/** Each community's own rules, so the Reviewer can respect bans on self-promotion and links. */
export async function communityRules(communities: string[], env: Env, f: typeof fetch = fetch): Promise<Record<string, string>> {
  const token = await redditToken(env, f);
  const out: Record<string, string> = {};
  await Promise.all(
    [...new Set(communities)].slice(0, 6).map(async (c) => {
      try {
        const res = await f(`https://oauth.reddit.com/${c}/about/rules?raw_json=1`, { headers: { authorization: `Bearer ${token}`, "user-agent": userAgent(env) }, signal: AbortSignal.timeout(8_000) });
        if (!res.ok) return;
        const d = (await res.json()) as { rules?: { short_name?: string; description?: string }[] };
        out[c] = (d.rules ?? []).map((r) => `${r.short_name ?? ""}. ${r.description ?? ""}`).join(" ").slice(0, 3000);
      } catch {
        // Rules are a best-effort safety net; the reply still gets the standard checks.
      }
    }),
  );
  return out;
}
