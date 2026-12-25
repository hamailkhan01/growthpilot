import { afterEach, describe, expect, it } from "vitest";
import { runAgent } from "@/lib/agents/orchestrator";
import { communityRules, redditQueries, resetRedditToken, searchReddit } from "@/lib/sources/reddit";
import { businessName, searchBusinesses } from "@/lib/sources/serper";
import { html, publicDns } from "./helpers";

type Handler = (url: URL, init?: RequestInit) => Response | Promise<Response>;
const router = (h: Handler) => {
  const calls: { url: string; init?: RequestInit }[] = [];
  const f = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    calls.push({ url: url.toString(), init });
    return h(url, init);
  }) as typeof fetch;
  return { f, calls };
};
const json = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { "content-type": "application/json" } });
const ENV = { REDDIT_CLIENT_ID: "id", REDDIT_CLIENT_SECRET: "secret", REDDIT_USERNAME: "tester" };
const now = Math.floor(Date.now() / 1000);
const child = (id: string, extra: Record<string, unknown> = {}) => ({ data: { id, subreddit_name_prefixed: "r/candles", title: `Looking for soy candles ${id}`, selftext: "Any recommendations under $30?", permalink: `/r/candles/comments/${id}/x/`, created_utc: now - 3600, num_comments: 2, ...extra } });

afterEach(() => resetRedditToken());

describe("Reddit source (read-only)", () => {
  it("authenticates app-only, searches with buying phrases and skips locked, archived and NSFW threads", async () => {
    const { f, calls } = router((url) => {
      if (url.pathname === "/api/v1/access_token") return json({ access_token: "tok", expires_in: 3600 });
      return json({ data: { children: [child("a"), child("a"), child("b", { locked: true }), child("c", { over_18: true }), child("d", { archived: true }), child("e")] } });
    });
    const posts = await searchReddit(["soy candles"], ENV, f);
    expect(posts.map((p) => p.id)).toEqual(["a", "e"]);
    expect(posts[0]).toMatchObject({ source: "reddit", community: "r/candles", url: "https://www.reddit.com/r/candles/comments/a/x/" });
    const auth = calls[0].init?.headers as Record<string, string>;
    expect(auth.authorization).toBe(`Basic ${Buffer.from("id:secret").toString("base64")}`);
    expect(calls[1].url).toContain("oauth.reddit.com/search");
    expect(new URL(calls[1].url).searchParams.get("q")).toContain('"soy candles"');
    expect(calls.every((c) => (c.init?.method ?? "GET") !== "POST" || c.url.includes("access_token"))).toBe(true);
  });
  it("reads each community's rules", async () => {
    const { f } = router((url) => (url.pathname.includes("access_token") ? json({ access_token: "t" }) : json({ rules: [{ short_name: "No self-promotion", description: "Businesses may not advertise." }] })));
    expect((await communityRules(["r/candles"], ENV, f))["r/candles"]).toMatch(/No self-promotion/);
  });
  it("builds at most three queries", () => expect(redditQueries(["a", "b", "c", "d"])).toHaveLength(3));
});

describe("Serper business source", () => {
  it("keeps businesses' own sites and drops directories and social sites", async () => {
    const { f, calls } = router(() =>
      json({ organic: [{ title: "Glow Gift Shop | Gifts in Leeds", link: "https://glowgifts.example/about", snippet: "Independent gift shop stocking local makers." }, { title: "Top 10 gift shops - Yelp", link: "https://www.yelp.com/x" }, { title: "Glow on Instagram", link: "https://instagram.com/glow" }] }),
    );
    const out = await searchBusinesses(["independent boutique"], "Leeds", { SERPER_API_KEY: "k" }, f);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ name: "Glow Gift Shop", url: "https://glowgifts.example", location: "Leeds" });
    expect(JSON.parse(String(calls[0].init?.body)).q).toBe("independent boutique Leeds");
  });
  it("cleans business names", () => expect(businessName("Fern & Fig Café - Coffee in Sellwood")).toBe("Fern & Fig Café"));
});

/** A made-up live candle store, served through a fake fetch together with fake Reddit, Serper and Claude APIs. */
const store = {
  "https://candleco.example/": html({ title: "Soy Candles Handmade in Leeds | Wick & Wax", meta: "Hand-poured soy candles made in Leeds.", h1: "Hand-poured soy candles", body: `<p>We pour every candle by hand in Leeds, Yorkshire. Trim the wick to 5mm before every burn. Let the wax melt to the edges on the first burn to stop tunnelling.</p><a href="/products/lavender-soy-candle">Lavender</a><a href="/products/cedar-soy-candle">Cedar</a>` }),
  "https://candleco.example/products.json": JSON.stringify({ products: [
    { title: "Lavender Soy Candle", handle: "lavender-soy-candle", body_html: "<p>Lavender and chamomile, 40 hours of burn time.</p>", product_type: "Soy Candles", tags: ["soy candle", "gift"], variants: [{ price: "24.00" }], images: [{}] },
    { title: "Cedar Soy Candle", handle: "cedar-soy-candle", body_html: "<p>Cedarwood and smoke.</p>", product_type: "Soy Candles", tags: ["soy candle"], variants: [{ price: "26.00" }], images: [{}] },
    { title: "Wax Melts Sampler", handle: "wax-melts", body_html: "<p>Six scents.</p>", product_type: "Wax Melts", tags: ["wax melts"], variants: [{ price: "12.00" }], images: [{}] },
  ] }),
};

function liveRouter(aiReply?: (body: string) => string) {
  return router((url, init) => {
    const key = url.origin + url.pathname;
    if (key === "https://candleco.example/products.json") return json(JSON.parse(store[key]));
    if (key in store) return new Response(store[key as keyof typeof store], { headers: { "content-type": "text/html" } });
    if (url.hostname === "candleco.example") return new Response("nf", { status: 404 });
    if (url.pathname === "/api/v1/access_token") return json({ access_token: "tok" });
    if (url.hostname === "oauth.reddit.com" && url.pathname === "/search") return json({ data: { children: [child("p1", { title: "Looking for a soy candle gift under $30", selftext: "Any recommendations for a soy candle for my mum?" })] } });
    if (url.hostname === "oauth.reddit.com") return json({ rules: [] });
    if (url.hostname === "google.serper.dev") return json({ organic: [{ title: "Glow Gift Shop", link: "https://glowgifts.example", snippet: "Independent gift shop in Leeds stocking local makers." }] });
    if (url.hostname === "api.anthropic.com" && aiReply) return json({ content: [{ type: "text", text: aiReply(String(init?.body)) }] });
    return new Response("unexpected", { status: 500 });
  });
}

describe("runAgent on a live store", () => {
  it("reads the real pages and explains what's missing when no outreach sources are connected", async () => {
    const { f } = liveRouter();
    const r = await runAgent({ url: "candleco.example" }, { env: {}, fetch: f, resolve: publicDns });
    expect(r.store.source).toBe("live");
    expect(r.store.platform).toBe("shopify");
    expect(r.profile.terms[0]).toBe("soy candles");
    expect(r.modes).toEqual({ ai: "rules", posts: "none", businesses: "none" });
    expect(r.notes.join(" ")).toMatch(/REDDIT_CLIENT_ID.*/);
    expect(r.notes.join(" ")).toMatch(/SERPER_API_KEY/);
    expect(r.steps.find((s) => s.agent === "buyers")?.mode).toBe("skipped");
  });
  it("uses Reddit and Serper when keys are set, and asks for the sender's address", async () => {
    const { f } = liveRouter();
    const r = await runAgent({ url: "candleco.example" }, { env: { ...ENV, SERPER_API_KEY: "k" }, fetch: f, resolve: publicDns });
    expect(r.modes).toMatchObject({ posts: "reddit", businesses: "serper" });
    expect(r.buyers[0]).toMatchObject({ tier: "hot" });
    expect(r.buyers[0].draft?.text).toMatch(/I run Wick & Wax/);
    expect(r.partners[0].business.name).toBe("Glow Gift Shop");
    expect(r.partners[0].draft?.checks.find((c) => c.id === "address")?.ok).toBe(false);
    expect(r.notes.join(" ")).toMatch(/business address/);
    const withSender = await runAgent({ url: "candleco.example", sender: { name: "Ana Price", address: "1 Sample Row, Leeds LS1 1AA" } }, { env: { ...ENV, SERPER_API_KEY: "k" }, fetch: f, resolve: publicDns });
    expect(withSender.partners[0].draft?.approvedByReviewer).toBe(true);
  });
  it("sends AI drafts back to the writer until the reviewer passes them", async () => {
    let n = 0;
    const { f } = liveRouter((body) => {
      if (!body.includes("forum post")) return JSON.stringify({ subject: "Candles for Glow Gift Shop", body: "Hi Glow Gift Shop team,\n\nI saw you stock local makers in Leeds. We pour soy candles by hand in Leeds and would be glad to offer wholesale pricing.\n\nWould you be open to seeing our line sheet?" });
      n++;
      return JSON.stringify({ reply: n === 1 ? "Wick & Wax makes the best soy candle gifts, buy now!! Trim the wick and let it melt to the edges on the first burn. Our lavender one is lovely." : "Trim the wick to 5mm before every burn and let the wax melt to the edges the first time, so it doesn't tunnel. Full disclosure: I run Wick & Wax, and our Lavender Soy Candle ($24) might suit a gift. Happy to share a link." });
    });
    const r = await runAgent({ url: "candleco.example", sender: { name: "Ana Price", address: "1 Sample Row, Leeds LS1 1AA" } }, { env: { ...ENV, SERPER_API_KEY: "k", ANTHROPIC_API_KEY: "sk-test" }, fetch: f, resolve: publicDns });
    expect(r.modes.ai).toBe("anthropic");
    expect(r.buyers[0].draft).toMatchObject({ revisions: 1, approvedByReviewer: true });
    expect(r.buyers[0].draft?.text).toMatch(/^Trim the wick/);
    expect(r.partners[0].draft?.text).toMatch(/If this isn't relevant, just reply "no"/);
    expect(r.partners[0].draft?.approvedByReviewer).toBe(true);
  });
  it("falls back to the rule-based writer when the AI returns junk", async () => {
    const { f } = liveRouter(() => "not json at all");
    const r = await runAgent({ url: "candleco.example" }, { env: { ...ENV, ANTHROPIC_API_KEY: "sk-test" }, fetch: f, resolve: publicDns });
    expect(r.buyers[0].draft?.text).toMatch(/Full disclosure: I run Wick & Wax/);
    expect(r.buyers[0].draft?.approvedByReviewer).toBe(true);
  });
});
