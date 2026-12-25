import type { Post } from "@/lib/types";

type Route = { status?: number; body: string; type?: string; headers?: Record<string, string> };

/** A fake fetch for a made-up live store: map of full URL (or path on any host) to responses. */
export function fakeSite(routes: Record<string, Route>) {
  const calls: string[] = [];
  const f = (async (input: RequestInfo | URL) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    calls.push(url.toString());
    const r = routes[url.toString()] ?? routes[url.origin + url.pathname] ?? routes[url.pathname];
    if (!r) return new Response("<html><body>Not found</body></html>", { status: 404, headers: { "content-type": "text/html" } });
    return new Response(r.body, { status: r.status ?? 200, headers: { "content-type": r.type ?? "text/html", ...(r.headers ?? {}) } });
  }) as typeof fetch;
  return { fetch: f, calls };
}

export const publicDns = async () => ["93.184.215.14"];

export const html = (o: { title?: string; meta?: string; h1?: string; body?: string; head?: string }) =>
  `<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width"><title>${o.title ?? "Shop"}</title>${o.meta ? `<meta name="description" content="${o.meta}">` : ""}${o.head ?? ""}</head><body>${o.h1 ? `<h1>${o.h1}</h1>` : ""}${o.body ?? ""}</body></html>`;

export const post = (p: Partial<Post> & { title: string; body?: string }): Post => ({
  id: p.id ?? p.title.slice(0, 12),
  source: "sample",
  community: p.community ?? "r/test",
  body: p.body ?? "",
  url: "https://www.reddit.com/r/test/comments/x/",
  createdAt: p.createdAt ?? new Date(Date.now() - 86_400_000).toISOString(),
  comments: p.comments ?? 3,
  rules: p.rules,
  title: p.title,
});
