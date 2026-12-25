/**
 * Three fictional stores, served through a fake fetch so the real Reader agent reads them exactly like a
 * live site. Each one has realistic problems planted on purpose. All names and domains are invented
 * (.example is a reserved domain that can never be a real store).
 */

interface FileFixture {
  status?: number;
  type?: string;
  body: string;
  ms?: number;
}

export interface SampleStore {
  id: string;
  host: string;
  label: string;
  blurb: string;
  vertical: "coffee" | "pets" | "office";
  files: Record<string, FileFixture>;
}

const page = (o: { title: string; meta?: string; og?: string; head?: string; body: string; lang?: string; viewport?: boolean; shopify?: boolean; woo?: boolean }) => `<!doctype html>
<html lang="${o.lang ?? "en"}">
<head>
<meta charset="utf-8">
${o.viewport === false ? "" : '<meta name="viewport" content="width=device-width, initial-scale=1">'}
<title>${o.title}</title>
${o.meta ? `<meta name="description" content="${o.meta}">` : ""}
${o.og ? `<meta property="og:image" content="${o.og}">` : ""}
${o.shopify ? '<link rel="preconnect" href="https://cdn.shopify.com"><script>window.Shopify = window.Shopify || {}; Shopify.theme = {"name":"Dawn"};</script>' : ""}
${o.woo ? "<link rel='stylesheet' href='/wp-content/plugins/woocommerce/assets/css/woocommerce.css'>" : ""}
${o.head ?? ""}
</head>
<body>
${o.body}
</body>
</html>`;

const ld = (data: unknown) => `<script type="application/ld+json">${JSON.stringify(data)}</script>`;

// ---------------------------------------------------------------- Kettle & Crane (coffee, Shopify)

const kcProducts = [
  { handle: "ethiopia-guji-light-roast", title: "Ethiopia Guji Light Roast", type: "Coffee Beans", tags: ["light roast", "single origin", "pour over"], price: "18.00", body: "<p>Bright and floral with notes of jasmine, peach and bergamot. Grown at 2,000 metres by smallholder farmers in Guji. Light roasts shine in pour-over, where the clarity of the cup really shows.</p>" },
  { handle: "colombia-huila-medium-roast", title: "Colombia Huila Medium Roast", type: "Coffee Beans", tags: ["medium roast", "single origin"], price: "16.00", body: "<p>Our best seller. Tastes great.</p>" },
  { handle: "midnight-espresso-blend", title: "Midnight Espresso Blend", type: "Coffee Beans", tags: ["dark roast", "espresso"], price: "17.00", body: "<p>Chocolate, molasses and a heavy body. Built for espresso machines and moka pots, and it holds up well under milk in a latte or flat white.</p>" },
  { handle: "decaf-swiss-water-colombia", title: "Decaf Swiss Water Colombia", type: "Coffee Beans", tags: ["decaf", "medium roast"], price: "17.00", body: "<p>Decaf.</p>" },
  { handle: "single-origin-sampler", title: "Single Origin Sampler (4 x 4oz)", type: "Coffee Beans", tags: ["gift", "sampler"], price: "28.00", body: "<p>Four 4oz bags of our current single origins. A good gift for someone who is just getting into specialty coffee.</p>" },
  { handle: "hand-burr-coffee-grinder", title: "Hand Burr Coffee Grinder", type: "Brewing Equipment", tags: ["grinder", "gift"], price: "59.00", body: "<p>Steel conical burrs and 30 grind settings, from espresso fine to French press coarse. Grind just before brewing for the freshest taste.</p>" },
  { handle: "glass-pour-over-dripper", title: "Glass Pour-Over Dripper", type: "Brewing Equipment", tags: ["pour over"], price: "24.00", body: "<p>Nice dripper.</p>" },
  { handle: "monthly-coffee-subscription", title: "Monthly Coffee Subscription", type: "Subscription", tags: ["subscription", "gift"], price: "15.00", body: "<p>A fresh 12oz bag every month, roasted the week it ships. Skip or cancel anytime.</p>" },
];

const kcNav = `<header><a href="/"><img src="/logo.png"></a><nav><a href="/collections/coffee">Coffee</a> <a href="/collections/brewing-equipment">Brewing gear</a> <a href="/pages/faq">FAQ</a> <a href="/cart">Cart</a></nav></header>`;

const kcHome = page({
  title: "Home – Kettle &amp; Crane",
  shopify: true,
  body: `${kcNav}
<main>
<h1>Welcome to Kettle &amp; Crane</h1>
<img src="/hero.jpg">
<h2>Fresh roasted, every week</h2>
<p>We are a small roastery in Portland, Oregon. We roast every Tuesday and ship within two days, so your beans arrive at their best. We ship across the USA. Free shipping on orders over $40.</p>
<h2>Shop our coffee</h2>
<ul>${kcProducts.slice(0, 4).map((p) => `<li><a href="/products/${p.handle}"><img src="/img/${p.handle}.jpg"> ${p.title}</a> $${p.price}</li>`).join("")}</ul>
<h2>Brewing tips</h2>
<p>Use 1 gram of coffee for every 16 grams of water. Grind just before brewing for the freshest taste. Light roasts shine in pour-over, while medium roasts work well in drip machines and French press. Store beans in an airtight container away from light, and drink them within a month of the roast date.</p>
<form><label>Get 10% off your first order</label><input type="email" name="email" placeholder="Email"><button>Sign up</button></form>
</main>
<footer><p>© Kettle &amp; Crane Coffee Roasters</p></footer>`,
});

const kcProductPage = (p: (typeof kcProducts)[number]) =>
  page({
    title: `${p.title} – Kettle &amp; Crane`,
    meta: p.body.replace(/<[^>]+>/g, "").slice(0, 150),
    shopify: true,
    body: `${kcNav}<main><h1>${p.title}</h1><img src="/img/${p.handle}.jpg"><img src="/img/${p.handle}-2.jpg" alt="${p.title} bag"><p class="price">$${p.price}</p>${p.body}<button>Add to cart</button></main>`,
  });

// ---------------------------------------------------------------- Pawsome Threads (pet clothing, Shopify)

const ptProducts = [
  { handle: "cable-knit-dog-sweater-merino", title: "Cable Knit Dog Sweater – Merino Wool – Handmade for Small Breeds", type: "Dog Sweaters", tags: ["dog sweater", "merino", "small breeds"], price: "42.00", body: "<p>Hand-knitted from soft merino wool that stays warm even when damp. The stretchy cable knit fits deep-chested breeds like Italian greyhounds and whippets without riding up.</p>" },
  { handle: "waterproof-dog-raincoat", title: "Waterproof Dog Raincoat", type: "Dog Raincoats", tags: ["dog raincoat", "waterproof"], price: "36.00", body: "<p>Fully waterproof shell with a fleece lining and reflective trim for evening walks. Velcro fastening under the belly, so it goes on in seconds.</p>" },
  { handle: "fleece-dog-hoodie", title: "Fleece Dog Hoodie", type: "Dog Sweaters", tags: ["dog hoodie", "fleece"], price: "29.00", body: "<p>Cosy anti-pill fleece with a soft hood. Machine washable at 30°C.</p>" },
  { handle: "greyhound-turtleneck", title: "Greyhound Turtleneck Sweater", type: "Dog Sweaters", tags: ["greyhound", "dog sweater"], price: "48.00", body: "<p>Cut long in the back and high in the neck for greyhounds, lurchers and whippets, which lose heat fast because of their thin coats and low body fat.</p>" },
  { handle: "owner-dog-beanie-set", title: "Matching Owner & Dog Beanie Set", type: "Accessories", tags: ["gift", "matching"], price: "38.00", body: "<p>A beanie for you and a matching snood for your dog. A popular gift.</p>" },
  { handle: "flannel-dog-pajamas", title: "Flannel Dog Pajamas", type: "Dog Sleepwear", tags: ["dog pajamas"], price: "27.00", body: "<p>Soft brushed flannel pajamas for chilly nights. Easy leg holes and a stretch neckline.</p>" },
];

const ptNav = `<header><a href="/"><img src="/logo.png" alt="Pawsome Threads"></a><nav><a href="/collections/dog-sweaters">Sweaters</a> <a href="/collections/raincoats">Raincoats</a> <a href="/blogs/journal">Journal</a> <a href="/pages/size-guide">Size guide</a></nav></header>`;

const ptHome = page({
  title: "Pawsome Threads | Handmade Dog Sweaters, Raincoats &amp; Pajamas for Small and Thin-Coated Breeds",
  meta: "Handmade dog sweaters and raincoats for small and thin-coated breeds. Knitted in Asheville, North Carolina. Shipping to the US and Canada.",
  og: "https://pawsomethreads.example/og.jpg",
  shopify: true,
  head: ld({ "@context": "https://schema.org", "@type": "Organization", name: "Pawsome Threads", url: "https://pawsomethreads.example" }),
  body: `${ptNav}
<main>
<h1>Handmade sweaters for small dogs who get cold</h1>
<img src="/hero.jpg" alt="Italian greyhound in a red cable knit sweater">
<p>Every Pawsome Threads sweater is knitted by hand in Asheville, North Carolina. We design for the dogs that shiver first: chihuahuas, Italian greyhounds, whippets, dachshunds and other small or thin-coated breeds. We ship to the US and Canada.</p>
<h2>Why small dogs need a sweater</h2>
<p>Small breeds and dogs with thin coats lose heat fast, especially below 45°F (7°C). A good sweater should cover the chest and belly, leave room for the legs to move, and never rub under the arms. Measure from the base of the neck to the base of the tail to find the right length, and measure the widest part of the chest for the girth.</p>
<h2>Bestsellers</h2>
<ul>${ptProducts.slice(0, 4).map((p) => `<li><a href="/products/${p.handle}"><img src="/img/${p.handle}.jpg" alt="${p.title}"> ${p.title}</a> $${p.price}</li>`).join("")}</ul>
</main>
<footer><p>© Pawsome Threads</p></footer>`,
});

const ptProductPage = (p: (typeof ptProducts)[number]) =>
  page({
    title: `${p.title} | Pawsome Threads Handmade Dog Clothes`,
    meta: "Shop handmade dog clothes at Pawsome Threads.",
    og: `https://pawsomethreads.example/img/${p.handle}.jpg`,
    shopify: true,
    head: ld({ "@context": "https://schema.org", "@type": "Product", name: p.title, description: p.body.replace(/<[^>]+>/g, ""), offers: { "@type": "Offer", price: p.price, priceCurrency: "USD" } }),
    body: `${ptNav}<main><h1>${p.title}</h1><img src="/img/${p.handle}.jpg" alt="${p.title}"><p class="price">$${p.price}</p>${p.body}<button>Add to cart</button></main>`,
  });

// ---------------------------------------------------------------- Lumen Desk Co. (office furniture, WooCommerce)

const ldProducts = [
  { slug: "lumen-pro-standing-desk", name: "Lumen Pro Standing Desk", price: "549.00", category: "Standing Desks", noindex: true, desc: "Dual-motor electric standing desk with a height range of 62 to 127 cm, four memory presets and a 10-year frame warranty. Set the desk so your elbows sit at about 90 degrees when typing." },
  { slug: "dual-monitor-arm", name: "Dual Monitor Arm", price: "129.00", category: "Monitor Arms", noindex: false, desc: "Gas-spring arm for two screens up to 32 inches. Put the top of your monitor at or slightly below eye level to keep your neck neutral." },
  { slug: "anti-fatigue-mat", name: "Anti-Fatigue Standing Mat", price: "59.00", category: "Accessories", noindex: false, desc: "Contoured foam mat that makes standing more comfortable. Alternate sitting and standing every 30 to 60 minutes rather than standing all day." },
  { slug: "under-desk-cable-tray", name: "Under-Desk Cable Tray", price: "35.00", category: "Accessories", noindex: false, desc: "Steel tray that keeps power strips and cables off the floor and moves with the desk." },
];

const ldNav = `<header><a href="/" class="logo">Lumen Desk Co.</a><nav><a href="/shop/">Shop</a> <a href="/for-teams/">For teams</a> <a href="/blog/">Blog</a> <a href="/contact/">Contact</a></nav></header>`;
const bloat = `<script>window.__THEME_CONFIG__=${JSON.stringify({ padding: "x".repeat(620_000) })};</script>`;

const ldHome = page({
  title: "Standing Desks &amp; Ergonomic Office Furniture | Lumen Desk Co.",
  meta: "Electric standing desks, monitor arms and ergonomic accessories designed in Austin, Texas. Volume pricing for teams of 10 or more.",
  og: "https://lumendesk.example/og.jpg",
  woo: true,
  head: bloat,
  body: `${ldNav}
<main>
<div class="hero"><img src="/hero.jpg" alt="Lumen Pro standing desk in a bright office"><p class="hero-title">Work better on your feet</p></div>
<p>Lumen Desk Co. designs electric standing desks and ergonomic accessories in Austin, Texas. We ship across the United States and offer volume pricing for teams of 10 or more, with free white-glove setup for office orders.</p>
<h2>Our desks</h2>
<ul>${ldProducts.map((p) => `<li><a href="/product/${p.slug}/"><img src="/img/${p.slug}.jpg" alt="${p.name}"> ${p.name}</a> <span class="price">$${p.price}</span></li>`).join("")}</ul>
<h2>Customer reviews</h2>
<p>"Our whole team switched to Lumen desks and back pain complaints dropped." – Office manager, design studio. Rated 4.8 out of 5 from 212 reviews.</p>
<h2>Free shipping and 30-day returns</h2>
<p>Free shipping on orders over $300. Not happy? Return it within 30 days for a full refund.</p>
<form><input type="email" name="email" placeholder="Your work email"><button>Get the ergonomics checklist</button></form>
</main>`,
});

const ldProductPage = (p: (typeof ldProducts)[number]) =>
  page({
    title: `${p.name} | Lumen Desk Co.`,
    meta: p.desc.slice(0, 155),
    og: `https://lumendesk.example/img/${p.slug}.jpg`,
    woo: true,
    head: `${p.noindex ? '<meta name="robots" content="noindex, nofollow">' : ""}<link rel="canonical" href="https://lumendesk.example/product/${p.slug}/">${ld({ "@context": "https://schema.org", "@type": "Product", name: p.name, category: p.category, description: p.desc, offers: { "@type": "Offer", price: p.price, priceCurrency: "USD" }, aggregateRating: { "@type": "AggregateRating", ratingValue: "4.8", reviewCount: "212" } })}`,
    body: `${ldNav}<main><h1>${p.name}</h1><img src="/img/${p.slug}.jpg" alt="${p.name}"><p class="price">$${p.price}</p><p>${p.desc}</p><p>Free shipping on orders over $300 and 30-day returns.</p><button>Add to cart</button></main>`,
  });

const shopifyRobots = "User-agent: *\nDisallow: /admin\nDisallow: /cart\nDisallow: /checkout\nSitemap: /sitemap.xml\n";
const sitemapIndex = (host: string, n: number) => `<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${Array.from({ length: n }, (_, i) => `<sitemap><loc>https://${host}/sitemap_${i + 1}.xml</loc></sitemap>`).join("")}</sitemapindex>`;
const json = (data: unknown): FileFixture => ({ type: "application/json", body: JSON.stringify(data), ms: 140 });
const html = (body: string, ms = 320): FileFixture => ({ type: "text/html; charset=utf-8", body, ms });

const shopifyFeed = (list: { handle: string; title: string; type: string; tags: string[]; price: string; body: string }[]) =>
  json({ products: list.map((p, i) => ({ id: 1000 + i, title: p.title, handle: p.handle, body_html: p.body, product_type: p.type, tags: p.tags, variants: [{ price: p.price }], images: [{}, {}] })) });

export const SAMPLE_STORES: SampleStore[] = [
  {
    id: "kettle-crane",
    host: "kettleandcrane.example",
    label: "Kettle & Crane",
    blurb: "Small-batch coffee roaster on Shopify",
    vertical: "coffee",
    files: {
      "/": html(kcHome, 640),
      "/robots.txt": { type: "text/plain", body: shopifyRobots, ms: 60 },
      "/sitemap.xml": { type: "application/xml", body: sitemapIndex("kettleandcrane.example", 4), ms: 80 },
      "/products.json": shopifyFeed(kcProducts),
      ...Object.fromEntries(kcProducts.map((p) => [`/products/${p.handle}`, html(kcProductPage(p), 410)])),
      "/collections/coffee": html(page({ title: "Coffee – Kettle &amp; Crane", shopify: true, body: `${kcNav}<main><h1>Coffee</h1><ul>${kcProducts.filter((p) => p.type === "Coffee Beans").map((p) => `<li><a href="/products/${p.handle}"><img src="/img/${p.handle}.jpg"> ${p.title}</a></li>`).join("")}</ul></main>` }), 380),
    },
  },
  {
    id: "pawsome-threads",
    host: "pawsomethreads.example",
    label: "Pawsome Threads",
    blurb: "Handmade dog sweaters on Shopify",
    vertical: "pets",
    files: {
      "/": html(ptHome, 520),
      "/robots.txt": { type: "text/plain", body: shopifyRobots, ms: 60 },
      "/sitemap.xml": { type: "application/xml", body: sitemapIndex("pawsomethreads.example", 4), ms: 80 },
      "/products.json": shopifyFeed(ptProducts),
      ...Object.fromEntries(ptProducts.map((p) => [`/products/${p.handle}`, html(ptProductPage(p), 450)])),
      "/collections/dog-sweaters": html(page({ title: "Dog Sweaters | Pawsome Threads", meta: "Hand-knitted dog sweaters for small and thin-coated breeds.", shopify: true, body: `${ptNav}<main><h1>Dog Sweaters</h1><p>Hand-knitted sweaters in merino and fleece, sized for small and thin-coated breeds.</p></main>` }), 400),
      "/blogs/journal": html(page({ title: "Journal | Pawsome Threads", meta: "Stories and care guides from Pawsome Threads.", shopify: true, body: `${ptNav}<main><h1>Journal</h1><article><h2><a href="/blogs/journal/meet-the-knitters">Meet the knitters</a></h2><p>A visit to the studio where every sweater is made.</p></article></main>` }), 360),
    },
  },
  {
    id: "lumen-desk",
    host: "lumendesk.example",
    label: "Lumen Desk Co.",
    blurb: "Standing desks on WooCommerce, sells to teams",
    vertical: "office",
    files: {
      "/": html(ldHome, 3400),
      "/robots.txt": { type: "text/plain", body: "User-agent: *\nDisallow: /wp-admin/\nAllow: /wp-admin/admin-ajax.php\n", ms: 90 },
      "/sitemap.xml": { status: 404, type: "text/html", body: "<html><body>Not found</body></html>", ms: 90 },
      "/products.json": { status: 404, type: "text/html", body: "<html><body>Not found</body></html>", ms: 90 },
      ...Object.fromEntries(ldProducts.map((p) => [`/product/${p.slug}/`, html(ldProductPage(p), 2100)])),
      "/shop/": html(page({ title: "Shop | Lumen Desk Co.", meta: "Shop standing desks and ergonomic accessories.", woo: true, body: `${ldNav}<main><h1>Shop</h1><ul>${ldProducts.map((p) => `<li><a href="/product/${p.slug}/">${p.name}</a></li>`).join("")}</ul></main>` }), 1900),
      "/blog/": html(page({ title: "Blog | Lumen Desk Co.", meta: "Ergonomics tips from Lumen Desk Co.", woo: true, body: `${ldNav}<main><h1>Blog</h1><article><h2><a href="/blog/we-moved-to-a-new-warehouse/">We moved to a new warehouse</a></h2></article></main>` }), 1700),
    },
  },
];

export const sampleById = (id: string) => SAMPLE_STORES.find((s) => s.id === id);
export const sampleByHost = (host: string) => SAMPLE_STORES.find((s) => s.host === host.replace(/^www\./, ""));

/** A fetch that serves a sample store's files, with simulated load times so results are realistic and repeatable. */
export function sampleFetch(store: SampleStore) {
  const fakeFetch = (async (input: RequestInfo | URL) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    if (url.hostname !== store.host) return new Response("Not found", { status: 404, headers: { "content-type": "text/plain" } });
    const file = store.files[url.pathname] ?? store.files[url.pathname.replace(/\/$/, "")] ?? store.files[`${url.pathname}/`];
    if (!file) return new Response("<html><body>Not found</body></html>", { status: 404, headers: { "content-type": "text/html" } });
    return new Response(file.body, { status: file.status ?? 200, headers: { "content-type": file.type ?? "text/html", "x-simulated-ms": String(file.ms ?? 200) } });
  }) as typeof fetch;
  return { fetch: fakeFetch, resolve: async () => ["93.184.215.14"], simulatedTiming: true };
}
