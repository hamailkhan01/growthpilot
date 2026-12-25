import type { DataSource, PageSnap, Platform, Product, StoreSnapshot } from "../types";
import { clean, jsonLd, parsePage, storeNameFrom } from "./html";
import { assertPublicUrl, dnsResolver, normalizeUrl, type Resolver, UrlError } from "./url-guard";

export const USER_AGENT = "GrowthPilotBot/1.0 (+https://github.com/hamailkhan01/growthpilot; store audit on the owner's request)";
const MAX_BYTES = 2_000_000;
const TIMEOUT_MS = 8_000;

export interface ReadOptions {
  fetch?: typeof fetch;
  resolve?: Resolver;
  env?: Record<string, string | undefined>;
  source?: DataSource;
  now?: () => number;
  /** Sample stores report a simulated load time in a header instead of being timed. */
  simulatedTiming?: boolean;
}

interface Fetched {
  status: number;
  body: string;
  url: string;
  ms: number;
  contentType: string;
}

async function readLimited(res: Response): Promise<string> {
  if (!res.body) return "";
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BYTES) {
      await reader.cancel();
      break;
    }
    chunks.push(value);
  }
  const all = new Uint8Array(Math.min(size, MAX_BYTES));
  let offset = 0;
  for (const c of chunks) {
    all.set(c.subarray(0, all.length - offset), offset);
    offset += c.byteLength;
    if (offset >= all.length) break;
  }
  return new TextDecoder().decode(all);
}

function makeGet(o: Required<Pick<ReadOptions, "fetch" | "resolve" | "env" | "now" | "simulatedTiming">>) {
  return async function get(target: string): Promise<Fetched> {
    let url = new URL(target);
    const start = o.now();
    for (let hop = 0; hop < 5; hop++) {
      await assertPublicUrl(url, o.resolve, o.env);
      let res: Response;
      try {
        res = await o.fetch(url.toString(), {
          redirect: "manual",
          headers: { "user-agent": USER_AGENT, accept: "text/html,application/json;q=0.9,*/*;q=0.5" },
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
      } catch (e) {
        const timeout = e instanceof Error && /abort|timeout/i.test(e.name + e.message);
        throw new UrlError("unreachable", timeout ? `${url.hostname} took longer than ${TIMEOUT_MS / 1000}s to answer.` : `Couldn't connect to ${url.hostname}.`);
      }
      const location = res.headers.get("location");
      if (res.status >= 300 && res.status < 400 && location) {
        url = new URL(location, url);
        if (url.protocol !== "https:" && url.protocol !== "http:") throw new UrlError("blocked_url", "The store redirected to an address that can't be audited.");
        continue;
      }
      const body = await readLimited(res);
      const simulated = o.simulatedTiming ? Number(res.headers.get("x-simulated-ms")) : NaN;
      return { status: res.status, body, url: url.toString(), ms: Number.isFinite(simulated) ? simulated : o.now() - start, contentType: res.headers.get("content-type") ?? "" };
    }
    throw new UrlError("unreachable", "The store redirected too many times.");
  };
}

export function detectPlatform(html: string, shopifyJson: boolean): Platform {
  if (shopifyJson || /cdn\.shopify\.com|Shopify\.theme|shopify-section/i.test(html)) return "shopify";
  if (/wp-content\/plugins\/woocommerce|woocommerce/i.test(html)) return "woocommerce";
  return "website";
}

function currencyOf(html: string): string {
  const meta = html.match(/"currency"\s*:\s*"([A-Z]{3})"|priceCurrency"\s*:\s*"([A-Z]{3})"/);
  if (meta) return meta[1] ?? meta[2];
  if (/£\s?\d/.test(html)) return "GBP";
  if (/€\s?\d|\d\s?€/.test(html)) return "EUR";
  if (/\bRs\.?\s?\d|PKR/.test(html)) return "PKR";
  return "USD";
}

interface ShopifyProduct {
  title?: string;
  handle?: string;
  body_html?: string;
  product_type?: string;
  tags?: string[] | string;
  variants?: { price?: string }[];
  images?: unknown[];
}

function fromShopifyJson(raw: string, origin: string, currency: string): Product[] | null {
  try {
    const data = JSON.parse(raw) as { products?: ShopifyProduct[] };
    if (!Array.isArray(data.products)) return null;
    return data.products.slice(0, 50).map((p) => {
      const prices = (p.variants ?? []).map((v) => Number(v.price)).filter((n) => Number.isFinite(n) && n > 0);
      return {
        title: clean(p.title ?? ""),
        url: `${origin}/products/${p.handle ?? ""}`,
        price: prices.length ? Math.min(...prices) : null,
        currency,
        type: clean(p.product_type ?? ""),
        tags: (Array.isArray(p.tags) ? p.tags : (p.tags ?? "").split(",")).map((t) => t.trim()).filter(Boolean),
        description: clean(p.body_html ?? ""),
        images: p.images?.length ?? 0,
      };
    });
  } catch {
    return null;
  }
}

/** Product facts from JSON-LD (WooCommerce, most themes) with a fallback to the visible page. */
export function productFromPage(html: string, page: PageSnap, currency: string): Product | null {
  const item = jsonLd(html).find((i) => i["@type"] === "Product" || (Array.isArray(i["@type"]) && i["@type"].includes("Product")));
  if (item) {
    const offers = Array.isArray(item.offers) ? item.offers[0] : item.offers;
    const o = (offers ?? {}) as Record<string, unknown>;
    const price = Number(o.price ?? o.lowPrice);
    return {
      title: clean(String(item.name ?? page.h1[0] ?? page.title)),
      url: page.url,
      price: Number.isFinite(price) && price > 0 ? price : null,
      currency: typeof o.priceCurrency === "string" ? o.priceCurrency : currency,
      type: typeof item.category === "string" ? item.category : "",
      tags: [],
      description: clean(String(item.description ?? "")),
      images: page.images,
    };
  }
  if (!page.h1[0]) return null;
  const price = page.text.match(/[$£€]\s?(\d{1,5}(?:[.,]\d{2})?)/);
  return { title: page.h1[0], url: page.url, price: price ? Number(price[1].replace(",", ".")) : null, currency, type: "", tags: [], description: page.metaDescription, images: page.images };
}

const PRODUCT_PATH = /\/products?\/[^/]+\/?$/i;

/**
 * The Reader agent: fetches the home page, robots.txt, sitemap, Shopify's public product feed and a few
 * product, collection and blog pages, all through the SSRF guard. Same code for live stores and samples
 * (samples just pass a fake fetch).
 */
export async function readStore(input: string, opts: ReadOptions = {}): Promise<StoreSnapshot> {
  const o = { fetch: opts.fetch ?? fetch, resolve: opts.resolve ?? dnsResolver, env: opts.env ?? process.env, now: opts.now ?? Date.now, simulatedTiming: opts.simulatedTiming ?? false };
  const get = makeGet(o);
  const start = normalizeUrl(input);
  const home = await get(start.toString());
  if (home.status >= 400) {
    const hint = home.status === 403 || home.status === 429 || home.status === 503 ? " The site may block automated readers or be password-protected." : "";
    throw new UrlError("unreachable", `The store answered with error ${home.status}.${hint}`);
  }
  if (!/html/i.test(home.contentType) && !/<html/i.test(home.body)) throw new UrlError("unreachable", "That address didn't return a web page.");
  const finalUrl = new URL(home.url);
  const origin = finalUrl.origin;
  const warnings: string[] = [];
  const homePage = parsePage(home.body, home.url, "home", home.status, home.ms);
  const currency = currencyOf(home.body);

  const safe = async (path: string) => {
    try {
      const r = await get(new URL(path, origin).toString());
      return r.status < 400 ? r : null;
    } catch {
      return null;
    }
  };

  const [robots, sitemap, productsJson] = await Promise.all([safe("/robots.txt"), safe("/sitemap.xml"), safe("/products.json?limit=50")]);
  const shopifyProducts = productsJson && (/json/i.test(productsJson.contentType) || productsJson.body.trimStart().startsWith("{")) ? fromShopifyJson(productsJson.body, origin, currency) : null;
  const platform = detectPlatform(home.body, Boolean(shopifyProducts?.length));

  const links = homePage.internalLinks;
  const productUrls = shopifyProducts?.length
    ? shopifyProducts.slice(0, 3).map((p) => p.url)
    : links.filter((l) => PRODUCT_PATH.test(new URL(l).pathname)).slice(0, 4);
  const collection = links.find((l) => /\/(collections|product-category|category|shop)(\/|$)/i.test(new URL(l).pathname) && !/\/collections\/?$/.test(l));
  const blog = links.find((l) => /\/(blogs?|journal|news|articles?|guides?)(\/|$)/i.test(new URL(l).pathname));

  const extra: { url: string; kind: PageSnap["kind"] }[] = [
    ...productUrls.map((url) => ({ url, kind: "product" as const })),
    ...(collection ? [{ url: collection, kind: "collection" as const }] : []),
    ...(blog ? [{ url: blog, kind: "blog" as const }] : []),
  ];
  const fetched = await Promise.all(extra.map(async (e) => ({ ...e, res: await safe(e.url) })));
  const pages: PageSnap[] = [homePage];
  const products: Product[] = shopifyProducts ? [...shopifyProducts] : [];
  for (const f of fetched) {
    if (!f.res) {
      warnings.push(`Couldn't read ${new URL(f.url).pathname}`);
      continue;
    }
    const page = parsePage(f.res.body, f.res.url, f.kind, f.res.status, f.res.ms);
    pages.push(page);
    if (f.kind === "product" && !shopifyProducts) {
      const p = productFromPage(f.res.body, page, currency);
      if (p) products.push(p);
    }
  }
  if (!products.length) warnings.push("No products were found. Audit results for product pages are limited.");

  const sitemapUrls = sitemap ? (sitemap.body.match(/<loc>/gi) ?? []).length : null;
  return {
    url: home.url,
    origin,
    name: storeNameFrom(home.body, finalUrl.hostname),
    platform,
    source: opts.source ?? "live",
    pages,
    products,
    robotsTxt: robots ? robots.body.slice(0, 5000) : null,
    sitemapUrls,
    https: finalUrl.protocol === "https:",
    fetchedAt: new Date(o.now()).toISOString(),
    warnings,
  };
}
