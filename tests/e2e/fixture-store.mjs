// A tiny fake "live" Shopify store for end-to-end tests of the real Reader agent over HTTP.
import { createServer } from "node:http";

const page = (title, body, head = "") => `<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width"><title>${title}</title>${head}<script src="https://cdn.shopify.com/s/theme.js"></script></head><body>${body}</body></html>`;
const products = [
  { title: "Lavender Soy Candle", handle: "lavender-soy-candle", body_html: "<p>Calming.</p>", product_type: "Soy Candles", tags: ["soy candle"], variants: [{ price: "24.00" }], images: [] },
  { title: "Cedar Soy Candle", handle: "cedar-soy-candle", body_html: "<p>Woody.</p>", product_type: "Soy Candles", tags: ["soy candle"], variants: [{ price: "26.00" }], images: [] },
];
const routes = {
  "/": page("Home", `<h1>Welcome</h1><p>Hand-poured soy candles made in Leeds, Yorkshire. Trim the wick to 5mm before every burn.</p>${products.map((p) => `<a href="/products/${p.handle}"><img src="/i.jpg">${p.title}</a>`).join(" ")}`),
  "/robots.txt": "User-agent: *\nDisallow: /cart\n",
  "/sitemap.xml": "<urlset><url><loc>http://localhost:3901/</loc></url></urlset>",
  "/products.json": JSON.stringify({ products }),
  ...Object.fromEntries(products.map((p) => [`/products/${p.handle}`, page(`${p.title} – Wick & Wax`, `<h1>${p.title}</h1><p>£${p.variants[0].price}</p>${p.body_html}`)])),
};

createServer((req, res) => {
  const path = new URL(req.url ?? "/", "http://localhost").pathname;
  const body = routes[path];
  if (body === undefined) {
    res.writeHead(404, { "content-type": "text/html" });
    return res.end("<html><body>Not found</body></html>");
  }
  const type = path.endsWith(".json") ? "application/json" : path.endsWith(".txt") ? "text/plain" : path.endsWith(".xml") ? "application/xml" : "text/html; charset=utf-8";
  res.writeHead(200, { "content-type": type });
  res.end(body);
}).listen(3901, () => console.log("fixture store on http://localhost:3901"));
