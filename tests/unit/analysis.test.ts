import { beforeAll, describe, expect, it } from "vitest";
import { auditStore, robotsBlocksAll } from "@/lib/agents/auditor";
import { coverageFor, planKeywords } from "@/lib/agents/keywords";
import { profileStore } from "@/lib/agents/profiler";
import { parsePage } from "@/lib/reader/html";
import { readStore } from "@/lib/reader/read-store";
import { SAMPLE_STORES, sampleFetch } from "@/lib/samples/stores";
import type { StoreSnapshot } from "@/lib/types";

const snaps: Record<string, StoreSnapshot> = {};
beforeAll(async () => {
  for (const s of SAMPLE_STORES) snaps[s.id] = await readStore(`https://${s.host}`, { ...sampleFetch(s), source: "sample" });
});
const ids = (s: StoreSnapshot) => auditStore(s).issues.map((i) => i.id);

describe("auditor", () => {
  it("finds the problems planted in Kettle & Crane", () => {
    const a = auditStore(snaps["kettle-crane"]);
    expect(a.issues.map((i) => i.id)).toEqual(expect.arrayContaining(["home-title-generic", "meta-missing", "no-content", "thin-descriptions", "no-reviews", "h1-generic", "no-product-schema", "alt-text", "no-returns", "no-og-image"]));
    expect(a.issues.find((i) => i.id === "thin-descriptions")?.evidence.join(" ")).toContain("Decaf Swiss Water Colombia");
    expect(a.grade).toBe("F");
  });
  it("finds Lumen's hidden product page, missing sitemap and slow, heavy home page", () => {
    const a = auditStore(snaps["lumen-desk"]);
    expect(a.issues[0]).toMatchObject({ id: "noindex", severity: "critical" });
    expect(a.issues[0].evidence[0]).toContain("/product/lumen-pro-standing-desk/");
    expect(ids(snaps["lumen-desk"])).toEqual(expect.arrayContaining(["no-sitemap", "slow", "heavy", "h1-missing"]));
    expect(a.passed).toEqual(expect.arrayContaining(["Shows customer reviews", "Shipping and returns are visible"]));
  });
  it("finds Pawsome's long titles, duplicate meta descriptions and missing email signup", () => {
    expect(ids(snaps["pawsome-threads"])).toEqual(expect.arrayContaining(["titles", "meta-duplicate", "no-email-capture", "thin-content"]));
    expect(ids(snaps["pawsome-threads"])).not.toContain("no-content");
  });
  it("gives a well-built store a high score", () => {
    const home = parsePage(
      `<html lang="en"><head><meta name="viewport" content="width=device-width"><title>Handmade Leather Wallets | Hide &amp; Co</title><meta name="description" content="Handmade leather wallets and card holders, stitched by hand in Leeds. Free UK delivery and 60-day returns."><meta property="og:image" content="/og.jpg"></head><body><h1>Handmade leather wallets</h1><p>Rated 4.9 from 300 reviews. Free delivery and 60-day returns.</p><a href="/blogs/guides/how-to-choose-a-wallet">How to choose a wallet</a><form><input type="email"></form></body></html>`,
      "https://hide.example/", "home", 200, 300,
    );
    const product = parsePage(`<html><head><title>Slim Leather Wallet | Hide &amp; Co</title><meta name="description" content="Slim wallet."><script type="application/ld+json">{"@type":"Product","name":"Slim"}</script></head><body><h1>Slim Leather Wallet</h1><img src="a.jpg" alt="slim wallet"></body></html>`, "https://hide.example/products/slim", "product", 200, 300);
    const snap: StoreSnapshot = { url: "https://hide.example/", origin: "https://hide.example", name: "Hide & Co", platform: "shopify", source: "live", pages: [home, product], products: [{ title: "Slim Leather Wallet", url: "", price: 45, currency: "GBP", type: "Wallets", tags: [], description: "word ".repeat(90), images: 3 }], robotsTxt: "User-agent: *\nDisallow: /cart", sitemapUrls: 4, https: true, fetchedAt: "", warnings: [] };
    const a = auditStore(snap);
    expect(a.score).toBeGreaterThanOrEqual(85);
    expect(a.grade).toBe("A");
  });
  it("parses robots.txt groups correctly", () => {
    expect(robotsBlocksAll("User-agent: *\nDisallow: /")).toBe(true);
    expect(robotsBlocksAll("User-agent: *\nDisallow: /admin\nDisallow: /cart")).toBe(false);
    expect(robotsBlocksAll("User-agent: BadBot\nDisallow: /\n\nUser-agent: *\nDisallow: /cart")).toBe(false);
    expect(robotsBlocksAll("User-agent: Googlebot\nUser-agent: *\nDisallow: / # closed")).toBe(true);
  });
});

describe("profiler", () => {
  it("turns the catalog into search terms, not brand words", () => {
    const p = profileStore(snaps["kettle-crane"]);
    expect(p.terms).toEqual(expect.arrayContaining(["coffee beans", "single origin coffee", "coffee subscription"]));
    expect(p.terms.join(" ")).not.toMatch(/kettle|crane/i);
    expect(p.location).toBe("Portland, Oregon");
    expect(p.comparison).toEqual(expect.arrayContaining(["light roast", "medium roast"]));
    expect([p.priceMin, p.priceMax]).toEqual([15, 59]);
  });
  it("keeps advice sentences from the store's own pages, without menus or duplicates", () => {
    const p = profileStore(snaps["pawsome-threads"]);
    expect(p.tips).toContain("Measure from the base of the neck to the base of the tail to find the right length, and measure the widest part of the chest for the girth.");
    expect(p.tips.every((t) => !/Add to cart|Size guide/.test(t))).toBe(true);
    expect(profileStore(snaps["lumen-desk"]).terms.join(" ")).not.toMatch(/lumen/i);
    expect(profileStore(snaps["lumen-desk"]).bulkPricing).toBe(true);
  });
});

describe("keyword planner", () => {
  it("plans buyer searches with honest coverage and no made-up volumes", () => {
    const s = snaps["kettle-crane"];
    const kws = planKeywords(s, profileStore(s));
    expect(kws.length).toBeGreaterThanOrEqual(8);
    expect(kws.map((k) => k.keyword)).toEqual(expect.arrayContaining(["medium roast vs light roast", "coffee beans portland", "how to choose coffee beans"]));
    for (const k of kws) {
      expect(k.suggestedTitle.length).toBeLessThanOrEqual(60);
      expect(Object.keys(k)).not.toContain("volume");
    }
  });
  it("only counts a guide as covered by an actual article", () => {
    const s = snaps["pawsome-threads"];
    expect(coverageFor("dog sweaters", "guide", s.pages).coverage).toBe("partial");
    expect(coverageFor("dog sweaters", "collection", s.pages).coverage).toBe("covered");
    expect(coverageFor("cat beds", "collection", s.pages).coverage).toBe("gap");
  });
});
