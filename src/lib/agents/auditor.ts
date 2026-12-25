import type { Audit, AuditCategory, AuditIssue, PageSnap, Severity, StoreSnapshot } from "../types";

const WEIGHT: Record<Severity, number> = { critical: 20, high: 10, medium: 5, low: 2 };
const path = (url: string) => {
  try {
    return new URL(url).pathname || "/";
  } catch {
    return url;
  }
};
const clip = (s: string, n = 70) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
/** True when the rules for all crawlers ("User-agent: *") contain "Disallow: /". */
export function robotsBlocksAll(robots: string): boolean {
  let applies = false;
  let inAgents = false;
  for (const raw of robots.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim();
    const m = line.match(/^([a-z-]+)\s*:\s*(.*)$/i);
    if (!m) continue;
    const key = m[1].toLowerCase();
    const value = m[2].trim();
    if (key === "user-agent") {
      if (!inAgents) applies = false;
      inAgents = true;
      if (value === "*") applies = true;
      continue;
    }
    inAgents = false;
    if (applies && key === "disallow" && value === "/") return true;
  }
  return false;
}

const GENERIC_H1 = /^(welcome( to .*)?|home|homepage|shop|our store|hello|hi there)$/i;

/**
 * The Auditor agent: deterministic checks for the reasons stores get no search traffic and lose the
 * visitors they do get. Every issue cites the exact page and value it found, so nothing is guessed.
 */
export function auditStore(s: StoreSnapshot): Audit {
  const issues: AuditIssue[] = [];
  const passed: string[] = [];
  const add = (i: AuditIssue) => issues.push(i);
  const ok = (msg: string) => passed.push(msg);
  const home = s.pages.find((p) => p.kind === "home") ?? s.pages[0];
  const products = s.pages.filter((p) => p.kind === "product");
  const indexable = s.pages.filter((p) => p.status < 400);

  // ---- Findability
  const blockedAll = s.robotsTxt ? robotsBlocksAll(s.robotsTxt) : false;
  if (blockedAll) add({ id: "robots-blocks-all", category: "findability", severity: "critical", title: "robots.txt blocks every search engine", why: "\"Disallow: /\" tells Google not to read any page, so the store can't appear in search at all.", fix: "Remove the \"Disallow: /\" line (on Shopify, also turn off the storefront password).", evidence: ["robots.txt: Disallow: /"] });

  const noindex = indexable.filter((p) => p.noindex);
  if (noindex.length) add({ id: "noindex", category: "findability", severity: "critical", title: `${noindex.length === 1 ? "A page is" : `${noindex.length} pages are`} hidden from Google (noindex)`, why: "A noindex tag removes the page from search results, however good it is. It's often left behind by a theme or SEO plugin setting.", fix: "Remove the robots noindex meta tag from these pages (check your SEO plugin's per-page settings).", evidence: noindex.map((p) => `${path(p.url)}: <meta name="robots" content="noindex">`) });

  if (s.sitemapUrls === null) add({ id: "no-sitemap", category: "findability", severity: "high", title: "No sitemap.xml", why: "A sitemap lists every product and page so Google finds new products quickly instead of waiting to stumble on them.", fix: "Turn on the sitemap in your SEO plugin (WooCommerce: Yoast or Rank Math) and submit it in Google Search Console.", evidence: ["/sitemap.xml returned an error"] });
  else ok("Sitemap found");

  const titleIssues: string[] = [];
  for (const p of indexable) {
    if (!p.title) titleIssues.push(`${path(p.url)}: no title`);
    else if (p.title.length > 65) titleIssues.push(`${path(p.url)}: ${p.title.length} characters, Google cuts it off: "${clip(p.title)}"`);
  }
  if (titleIssues.length) add({ id: "titles", category: "findability", severity: "medium", title: "Page titles are missing or too long", why: "The title is the blue link in Google. Over about 60 characters it gets cut off, so the words that sell get hidden.", fix: "Keep titles under 60 characters: what it is first, then the store name (e.g. \"Merino Dog Sweater for Small Breeds | Pawsome Threads\").", evidence: titleIssues.slice(0, 5) });

  if (home && /^(home|homepage|welcome)\b/i.test(home.title)) add({ id: "home-title-generic", category: "findability", severity: "high", title: "Home page title doesn't say what you sell", why: `"${home.title}" gives Google and shoppers no idea what the store offers, so the home page can't rank for anything.`, fix: `Use a title like "${s.name}: [what you sell] in [where]", under 60 characters.`, evidence: [`/: "${home.title}"`] });

  const noMeta = indexable.filter((p) => !p.metaDescription);
  if (noMeta.length) add({ id: "meta-missing", category: "findability", severity: noMeta.some((p) => p.kind === "home") ? "high" : "medium", title: `${noMeta.length} ${noMeta.length === 1 ? "page has" : "pages have"} no meta description`, why: "Without one, Google shows a random snippet of the page, which usually earns fewer clicks.", fix: "Write a 120–155 character description for each page that says what it is and why to click.", evidence: noMeta.slice(0, 5).map((p) => path(p.url)) });

  const metaCount = new Map<string, PageSnap[]>();
  for (const p of indexable) if (p.metaDescription) metaCount.set(p.metaDescription, [...(metaCount.get(p.metaDescription) ?? []), p]);
  const dupes = [...metaCount.entries()].filter(([, list]) => list.length > 1);
  if (dupes.length) add({ id: "meta-duplicate", category: "findability", severity: "medium", title: "Several pages share the same meta description", why: "Identical descriptions make products look the same in search, and Google often ignores them.", fix: "Give each product its own description that names the product and its main benefit.", evidence: dupes.map(([m, list]) => `"${clip(m, 60)}" on ${list.length} pages`) });

  if (home && !home.h1.length) add({ id: "h1-missing", category: "findability", severity: "medium", title: "Home page has no main heading (H1)", why: "The H1 tells search engines what the page is about. Here the main message is styled text, not a heading.", fix: "Make the hero line an H1 that includes what you sell (e.g. \"Electric standing desks for home and office\").", evidence: ["/: no <h1> found"] });
  else if (home && home.h1.some((h) => GENERIC_H1.test(h))) add({ id: "h1-generic", category: "findability", severity: "medium", title: "Home page heading is generic", why: `"${home.h1[0]}" could be on any website. Shoppers and Google learn nothing about what you sell.`, fix: "Rewrite the H1 to say what you sell and who it's for.", evidence: [`/: <h1>${home.h1[0]}</h1>`] });

  const hasContent = s.pages.some((p) => p.kind === "blog") || s.pages.some((p) => p.internalLinks.some((l) => /\/(blogs?|journal|guides?|articles?)\//i.test(l)));
  const blogPage = s.pages.find((p) => p.kind === "blog");
  if (!hasContent) add({ id: "no-content", category: "findability", severity: "high", title: "No blog or buying guides", why: "Most shoppers start with a question (\"best grinder for pour-over\", \"does my dog need a sweater\"). Without guides, the store has nothing that can rank for those searches.", fix: "Publish one helpful guide per month that answers a real buyer question and links to the right products. The Keyword plan tab lists the best topics.", evidence: ["No blog, journal or guide pages linked from the site"] });
  else if (blogPage && (blogPage.text.match(/\b(how|best|guide|vs|tips?|choose|why)\b/gi) ?? []).length < 2) add({ id: "thin-content", category: "findability", severity: "medium", title: "The blog doesn't answer buyer questions", why: "Store news and announcements rarely get searched for. Guides that answer buying questions bring new visitors.", fix: "Add guides built around the questions in the Keyword plan tab.", evidence: [`${path(blogPage.url)}: ${blogPage.h2.slice(0, 2).map((h) => `"${h}"`).join(", ") || "no articles"}`] });
  else ok("Has a blog or guides section");

  // ---- Product pages
  const descWords = (d: string) => d.split(/\s+/).filter(Boolean).length;
  const thin = s.products.filter((p) => descWords(p.description) < 12);
  const short = s.products.filter((p) => descWords(p.description) < 40);
  if (s.products.length && thin.length) add({ id: "thin-descriptions", category: "product-pages", severity: thin.length / s.products.length > 0.25 ? "high" : "medium", title: `${thin.length} of ${s.products.length} products have almost no description`, why: "Google can't rank a product page with a few words on it, and shoppers can't tell why they should buy it.", fix: "Write at least 80 words per product: who it's for, what makes it different, materials or specs, and how to use it.", evidence: thin.slice(0, 5).map((p) => `${p.title}: "${clip(p.description || "(empty)", 50)}"`) });
  else if (s.products.length && short.length / s.products.length > 0.5) add({ id: "short-descriptions", category: "product-pages", severity: "low", title: "Product descriptions are short", why: "Pages with 80 or more useful words rank better and answer shoppers' questions before they leave to look elsewhere.", fix: "Add sizing or specs, who it's for and how to use or care for it.", evidence: short.slice(0, 4).map((p) => `${p.title}: ${descWords(p.description)} words`) });
  else if (s.products.length) ok("Product descriptions are detailed");

  const noProductLd = products.filter((p) => !p.structuredData.includes("Product"));
  if (products.length && noProductLd.length) add({ id: "no-product-schema", category: "product-pages", severity: "medium", title: "Product pages have no product data for Google", why: "Without Product structured data, Google can't show price, stock and star ratings under your listing, so you lose clicks to stores that have them.", fix: s.platform === "shopify" ? "Switch to a theme that outputs Product JSON-LD (Dawn does) or add a schema app." : "Turn on product schema in your SEO plugin.", evidence: noProductLd.slice(0, 4).map((p) => `${path(p.url)}: no Product JSON-LD`) });
  else if (products.length) ok("Product pages have structured data");

  const imgs = indexable.reduce((a, p) => a + p.images, 0);
  const missingAlt = indexable.reduce((a, p) => a + p.imagesMissingAlt, 0);
  if (imgs && missingAlt / imgs > 0.2) add({ id: "alt-text", category: "product-pages", severity: "medium", title: `${missingAlt} of ${imgs} images have no alt text`, why: "Alt text is how images show up in Google Images, where many shoppers browse products. It also makes the store usable with a screen reader.", fix: "Describe each product photo in a few words (e.g. \"light roast coffee beans in a kraft bag\").", evidence: indexable.filter((p) => p.imagesMissingAlt).slice(0, 4).map((p) => `${path(p.url)}: ${p.imagesMissingAlt} of ${p.images} images`) });
  else if (imgs) ok("Images have alt text");

  // ---- Trust and conversion
  const allText = s.pages.map((p) => p.text).join(" ").toLowerCase();
  const hasReviews = /\breviews?\b|\brated\b|★|stars?\b/.test(allText) || s.pages.some((p) => p.structuredData.includes("AggregateRating") || /aggregateRating/i.test(p.structuredData.join(",")));
  if (!hasReviews) add({ id: "no-reviews", category: "trust", severity: "high", title: "No customer reviews anywhere", why: "Most shoppers won't buy from a store they've never heard of without seeing reviews. It also means no star ratings in Google.", fix: "Install a reviews app (Judge.me has a free plan), email past customers for a review, and show reviews on product pages.", evidence: ["No reviews or ratings found on the pages read"] });
  else ok("Shows customer reviews");

  const shipping = /\bshipping\b|\bdelivery\b|\bships?\b/.test(allText);
  const returns = /\breturns?\b|\brefunds?\b|money.back/.test(allText);
  if (!returns) add({ id: "no-returns", category: "trust", severity: "medium", title: shipping ? "No returns policy on the pages shoppers see" : "No shipping or returns information", why: "\"What if it doesn't fit?\" is the top reason shoppers leave. Clear policies near the buy button lift conversion.", fix: "Add a one-line returns promise under the Add to cart button and link the full policy in the footer.", evidence: [shipping ? "Shipping is mentioned, but returns or refunds are not" : "Neither shipping nor returns are mentioned"] });
  else ok("Shipping and returns are visible");

  if (!s.pages.some((p) => p.hasEmailCapture)) add({ id: "no-email-capture", category: "trust", severity: "medium", title: "No way to capture visitors' emails", why: "Most first-time visitors don't buy. Without an email signup, every one of them is lost for good.", fix: "Add a signup form with a small reason to join (10% off, a guide) on the home page and in the footer.", evidence: ["No email input found"] });
  else ok("Has an email signup");

  if (home && !home.ogImage) add({ id: "no-og-image", category: "trust", severity: "low", title: "No preview image when the store is shared", why: "Links shared on WhatsApp, Facebook or X show a blank card instead of a product photo, so fewer people tap them.", fix: "Set a social sharing image in your theme settings (1200×630 px).", evidence: ["/: no og:image tag"] });

  // ---- Technical
  if (!s.https) add({ id: "no-https", category: "technical", severity: "critical", title: "The store isn't on HTTPS", why: "Browsers mark it \"Not secure\", which scares buyers away at checkout, and Google ranks it lower.", fix: "Turn on SSL in your hosting or domain settings and redirect all http traffic to https.", evidence: [s.url] });
  const slow = indexable.filter((p) => p.loadMs > 2500);
  if (slow.length) add({ id: "slow", category: "technical", severity: slow.some((p) => p.kind === "home") ? "high" : "medium", title: "Pages are slow to respond", why: "Over half of mobile visitors leave if a page takes more than 3 seconds, and speed is a Google ranking factor.", fix: "Use a caching plugin or CDN, compress images, and remove apps or plugins you don't use.", evidence: slow.slice(0, 4).map((p) => `${path(p.url)}: ${(p.loadMs / 1000).toFixed(1)}s to load the HTML`) });
  else ok("Pages respond quickly");
  const heavy = indexable.filter((p) => p.htmlBytes > 400_000);
  if (heavy.length) add({ id: "heavy", category: "technical", severity: "medium", title: "Pages are very heavy", why: "Large pages load slowly on phones, especially on mobile data.", fix: "Remove large inline scripts and unused theme features; load third-party widgets only where needed.", evidence: heavy.slice(0, 3).map((p) => `${path(p.url)}: ${Math.round(p.htmlBytes / 1024)} KB of HTML`) });
  if (home && !home.hasViewport) add({ id: "no-viewport", category: "technical", severity: "high", title: "Not set up for phones", why: "Without a viewport tag, phones show a tiny desktop page. Most store traffic is mobile.", fix: "Add <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"> to the theme.", evidence: ["/: no viewport meta tag"] });
  else ok("Mobile-friendly viewport");

  const score = Math.max(5, 100 - issues.reduce((a, i) => a + WEIGHT[i.severity], 0));
  const cats: AuditCategory[] = ["findability", "product-pages", "trust", "technical"];
  const categoryScores = Object.fromEntries(cats.map((c) => [c, Math.max(0, 100 - issues.filter((i) => i.category === c).reduce((a, i) => a + WEIGHT[i.severity] * 2, 0))])) as Record<AuditCategory, number>;
  const order: Severity[] = ["critical", "high", "medium", "low"];
  issues.sort((a, b) => order.indexOf(a.severity) - order.indexOf(b.severity));
  const grade = score >= 85 ? "A" : score >= 70 ? "B" : score >= 55 ? "C" : score >= 40 ? "D" : "F";
  return { score, grade, categoryScores, issues, passed };
}
