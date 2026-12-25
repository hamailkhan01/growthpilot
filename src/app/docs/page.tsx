import type { Metadata } from "next";
import { card, Footer, Nav } from "@/components/ui";

export const metadata: Metadata = { title: "API docs | GrowthPilot" };

const code = "block overflow-x-auto rounded-lg bg-slate-900 p-4 font-mono text-xs leading-relaxed text-slate-100";

const ENV = [
  ["ANTHROPIC_API_KEY or OPENAI_API_KEY", "Optional. The reply and email writers use the model; the Reviewer still checks every draft and sends it back up to 2 times."],
  ["REDDIT_CLIENT_ID, REDDIT_CLIENT_SECRET", "Optional. Searches real public Reddit posts (read-only app access) and reads each community's rules."],
  ["SERPER_API_KEY", "Optional. Finds real businesses through Google results (serper.dev)."],
  ["RATE_LIMIT_PER_MINUTE", "Optional. Requests per minute per IP (default 10 for /run, 20 for /audit)."],
];

export default function Docs() {
  return (
    <>
      <Nav />
      <main className="mx-auto max-w-4xl space-y-8 px-4 py-10">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">API docs</h1>
          <p className="mt-2 text-slate-600">
            Everything the app does is available as a JSON API. No key is needed for the demo; requests are rate-limited per IP. Full schema: <a className="font-semibold text-emerald-800 underline" href="/api/v1/openapi.json">/api/v1/openapi.json</a> (OpenAPI 3.1).
          </p>
        </div>

        <section className={`${card} p-6`}>
          <h2 className="text-lg font-semibold text-slate-900">POST /api/v1/run</h2>
          <p className="mt-1 text-sm text-slate-600">Runs every agent on one store. Send a store <code>url</code> or a <code>sample</code> id. For your own store, add <code>sender</code> so partner emails can be approved.</p>
          <pre className={`${code} mt-3`}>{`curl -X POST https://YOUR-DEPLOYMENT/api/v1/run \\
  -H "content-type: application/json" \\
  -d '{"sample": "kettle-crane"}'`}</pre>
          <pre className={`${code} mt-3`}>{`{
  "data": {
    "store":   { "name": "Kettle & Crane", "platform": "shopify", "products": [ ... ] },
    "audit":   { "score": 28, "grade": "F", "issues": [ { "id": "home-title-generic", "severity": "high", "evidence": [ "/: \\"Home – Kettle & Crane\\"" ], "fix": "..." } ] },
    "profile": { "terms": [ "coffee beans", "single origin coffee", ... ], "location": "Portland, Oregon" },
    "keywords": [ { "keyword": "medium roast vs light roast", "coverage": "partial", "priority": "high", "suggestedTitle": "..." } ],
    "buyers":  [ { "post": { "community": "r/pourover", "title": "..." }, "score": 100, "tier": "hot", "reasons": [ ... ],
                   "draft": { "text": "...", "checks": [ { "id": "disclosure", "ok": true } ], "approvedByReviewer": true } } ],
    "partners": [ { "business": { "name": "Fern & Fig Café" }, "score": 90, "draft": { "subject": "...", "text": "..." } } ],
    "steps":   [ { "agent": "reader", "detail": "5 pages and 8 products ...", "ms": 640, "mode": "sample" } ],
    "modes":   { "ai": "rules", "posts": "sample", "businesses": "sample" }
  }
}`}</pre>
        </section>

        <section className={`${card} p-6`}>
          <h2 className="text-lg font-semibold text-slate-900">POST /api/v1/audit</h2>
          <p className="mt-1 text-sm text-slate-600">Reads a store and returns the audit, store profile and keyword plan, without any outreach search. Works on any public website or Shopify store.</p>
          <pre className={`${code} mt-3`}>{`curl -X POST https://YOUR-DEPLOYMENT/api/v1/audit \\
  -H "content-type: application/json" \\
  -d '{"url": "mystore.com"}'`}</pre>
        </section>

        <section className={`${card} p-6`}>
          <h2 className="text-lg font-semibold text-slate-900">Other endpoints</h2>
          <ul className="mt-2 space-y-1 text-sm text-slate-700">
            <li>
              <code>GET /api/v1/samples</code>: the sample stores
            </li>
            <li>
              <code>GET /api/v1/health</code>: which live sources are connected (never returns keys)
            </li>
            <li>
              <code>GET /api/v1/openapi.json</code>: OpenAPI 3.1 schema
            </li>
          </ul>
        </section>

        <section className={`${card} p-6`}>
          <h2 className="text-lg font-semibold text-slate-900">Errors</h2>
          <p className="mt-1 text-sm text-slate-600">Every error has the same shape and a request id. Codes: <code>validation_error</code>, <code>invalid_url</code>, <code>blocked_url</code> (private or internal addresses), <code>unreachable</code> (422: the store is down, blocks bots or is password-protected), <code>rate_limited</code> (429, with Retry-After).</p>
          <pre className={`${code} mt-3`}>{`{ "error": { "code": "blocked_url", "message": "Private and local addresses can't be audited.", "requestId": "req_3f9a1c2b7d4e" } }`}</pre>
        </section>

        <section className={`${card} p-6`}>
          <h2 className="text-lg font-semibold text-slate-900">Live mode settings</h2>
          <p className="mt-1 text-sm text-slate-600">The store reader always works live. These server settings switch the other agents from sample data to live sources.</p>
          <table className="mt-3 w-full text-left text-sm">
            <tbody className="divide-y divide-slate-100">
              {ENV.map(([k, v]) => (
                <tr key={k}>
                  <td className="py-2 pr-4 align-top font-mono text-xs text-slate-800">{k}</td>
                  <td className="py-2 text-slate-600">{v}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </main>
      <Footer />
    </>
  );
}
