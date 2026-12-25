import { describe, expect, it } from "vitest";
import { parsePage, storeNameFrom, visibleText } from "@/lib/reader/html";
import { readStore } from "@/lib/reader/read-store";
import { SAMPLE_STORES, sampleFetch } from "@/lib/samples/stores";
import { fakeSite, html, publicDns } from "./helpers";

describe("parsePage", () => {
  const page = parsePage(
    `<html lang="en-GB"><head><title>Merino Dog Sweater | Paws</title><meta name="description" content="Warm &amp; soft."><meta name="robots" content="noindex"><meta property="og:image" content="/og.jpg"><link rel="canonical" href="https://paws.example/p"><script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"Product","name":"X"},{"@type":"BreadcrumbList"}]}</script></head>
     <body><h1>Merino <em>Sweater</em></h1><script>var hidden = "do not read";</script><img src=a.jpg><img src=b.jpg alt="dog"><a href="/products/a">A</a><a href="https://other.example/x">ext</a><a href="#top">top</a><form><input type="email"></form><p>Hello there.</p></body></html>`,
    "https://paws.example/p",
    "product",
    200,
    120,
  );
  it("reads the SEO fields", () => {
    expect(page.title).toBe("Merino Dog Sweater | Paws");
    expect(page.metaDescription).toBe("Warm & soft.");
    expect(page.h1).toEqual(["Merino Sweater"]);
    expect(page.noindex).toBe(true);
    expect(page.ogImage).toBe("/og.jpg");
    expect(page.canonical).toBe("https://paws.example/p");
    expect(page.lang).toBe("en-GB");
    expect(page.structuredData).toEqual(["Product", "BreadcrumbList"]);
    expect(page.images).toBe(2);
    expect(page.imagesMissingAlt).toBe(1);
    expect(page.hasEmailCapture).toBe(true);
    expect(page.internalLinks).toEqual(["https://paws.example/products/a"]);
  });
  it("never reads script contents as page text", () => {
    expect(page.text).not.toContain("do not read");
    expect(visibleText("<body><nav>Shop</nav><p>Grind fresh.</p></body>")).toBe("Shop\nGrind fresh.");
  });
  it("finds the store name in the title", () => {
    expect(storeNameFrom("<title>Home – Kettle &amp; Crane</title>", "x.example")).toBe("Kettle & Crane");
    expect(storeNameFrom("<title>Welcome</title>", "www.bean-shop.com")).toBe("Bean-shop");
  });
});

describe("readStore on the samples", () => {
  it.each(SAMPLE_STORES.map((s) => [s.id, s] as const))("%s reads pages and products", async (_id, s) => {
    const snap = await readStore(`https://${s.host}`, { ...sampleFetch(s), source: "sample" });
    expect(snap.products.length).toBeGreaterThanOrEqual(4);
    expect(snap.pages[0].kind).toBe("home");
    expect(snap.pages.some((p) => p.kind === "product")).toBe(true);
    expect(snap.source).toBe("sample");
  });
  it("detects Shopify from the public product feed and WooCommerce from its assets", async () => {
    const [kc, , lumen] = SAMPLE_STORES;
    expect((await readStore(`https://${kc.host}`, sampleFetch(kc))).platform).toBe("shopify");
    const l = await readStore(`https://${lumen.host}`, sampleFetch(lumen));
    expect(l.platform).toBe("woocommerce");
    expect(l.sitemapUrls).toBeNull();
    expect(l.products.find((p) => p.title === "Lumen Pro Standing Desk")?.price).toBe(549);
  });
});

describe("readStore safety and errors", () => {
  it("re-checks every redirect, so a store can't bounce the reader to an internal address", async () => {
    const site = fakeSite({ "https://shop.example/": { status: 302, body: "", headers: { location: "http://169.254.169.254/latest/meta-data" } } });
    await expect(readStore("shop.example", { fetch: site.fetch, resolve: publicDns, env: {} })).rejects.toMatchObject({ code: "blocked_url" });
    expect(site.calls).toEqual(["https://shop.example/"]);
  });
  it("follows normal redirects (http to https, apex to www)", async () => {
    const site = fakeSite({
      "http://shop.example/": { status: 301, body: "", headers: { location: "https://www.shop.example/" } },
      "https://www.shop.example/": { body: html({ title: "Shop | Things", h1: "Things" }) },
    });
    const snap = await readStore("http://shop.example", { fetch: site.fetch, resolve: publicDns, env: {} });
    expect(snap.url).toBe("https://www.shop.example/");
    expect(snap.https).toBe(true);
  });
  it("explains a blocked or password-protected store", async () => {
    const site = fakeSite({ "https://shop.example/": { status: 403, body: "denied" } });
    await expect(readStore("shop.example", { fetch: site.fetch, resolve: publicDns, env: {} })).rejects.toThrow(/error 403.*block automated readers/);
  });
  it("rejects non-HTML responses", async () => {
    const site = fakeSite({ "https://shop.example/": { body: "%PDF-1.7", type: "application/pdf" } });
    await expect(readStore("shop.example", { fetch: site.fetch, resolve: publicDns, env: {} })).rejects.toThrow(/didn't return a web page/);
  });
  it("caps the download size", async () => {
    const big = html({ title: "Big", body: `<p>${"word ".repeat(600_000)}</p>` });
    const site = fakeSite({ "https://shop.example/": { body: big } });
    const snap = await readStore("shop.example", { fetch: site.fetch, resolve: publicDns, env: {} });
    expect(snap.pages[0].htmlBytes).toBeLessThanOrEqual(2_000_000);
  });
  it("still works when a store has no products, with a warning", async () => {
    const site = fakeSite({ "https://blog.example/": { body: html({ title: "My Blog", h1: "Hello" }) } });
    const snap = await readStore("blog.example", { fetch: site.fetch, resolve: publicDns, env: {} });
    expect(snap.products).toEqual([]);
    expect(snap.warnings.join(" ")).toMatch(/No products/);
  });
});
