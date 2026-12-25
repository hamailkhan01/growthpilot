# GrowthPilot: AI growth agent for websites and Shopify stores

Many small stores aren't bad stores. People just can't find them. GrowthPilot is a team of AI agents that reads a store and explains why it gets no traffic. It finds people online who are asking for what the store sells, and businesses that could stock it. Then it drafts the replies and emails. **The owner approves every word. Nothing is posted or sent automatically.**

**Live demo:** https://growthpilot-s89b.vercel.app (the audit works on any real store; three fictional sample stores show the full outreach flow) 

![The agent's overview for a sample coffee roaster](docs/screenshots/overview.png)

## What the agents do

| # | Agent | What it does |
|---|---|---|
| 1 | **Reader** | Fetches the home page, products, a collection and a blog page, plus robots.txt and the sitemap. On Shopify it also reads the public `/products.json` feed. Every fetch goes through an SSRF guard. |
| 2 | **Auditor** | 20+ checks for why the store gets no traffic or loses visitors: noindex tags, a blocked robots.txt, a missing sitemap, generic titles, thin product pages, no product schema, missing alt text, no reviews, no returns policy, no email capture, slow or heavy pages, not mobile-ready. Every issue shows the evidence it found and how to fix it. |
| 3 | **Profiler** | Works out the search terms shoppers would use (from product types, tags and titles, never brand words), the audience, the location and the price range. It also collects advice sentences from the store's own pages. |
| 4 | **Keyword planner** | Builds buyer searches (best X, X under $N, X for audience, A vs B, X + city…). It checks the pages it read to see which searches the site already answers, then writes a page brief for each gap: title, meta description and outline. |
| 5 | **Buyer finder** | Searches public posts (Reddit) for people asking for what the store sells. Each post gets an explainable 0–100 buying-intent score: relevance, buying language, budget fit, how recent it is, competition. Sellers, promotions, DIY and health questions are filtered out. |
| 6 | **Reply writer** | Drafts a reply that helps first, using the store's own advice, and mentions the store once with a disclosure. If the community bans self-promotion, the reply leaves the store out entirely. |
| 7 | **Partner finder + email writer** | Finds businesses that could stock, resell or bulk-buy the products (cafés, boutiques, groomers, coworking spaces, designers…). It ranks them by type, distance and growth signals, and drafts a short email. |
| ✓ | **Reviewer** | Checks every draft. **Replies:** disclosure, never posing as a customer, the community's rules on promotion and links, only real catalog prices, no spam phrasing, length, help before the pitch. **Emails** (CAN-SPAM): honest subject, the sender's real name and postal address, an opt-out line. It sends AI drafts back to the writer until they pass, and re-checks the owner's edits live in the browser. |

## Screenshots

| Audit with evidence | Keyword plan with page briefs |
|---|---|
| ![Audit](docs/screenshots/audit.png) | ![Keywords](docs/screenshots/keywords.png) |

| Buyer post with a scored, reviewed reply | Partner email with CAN-SPAM checks |
|---|---|
| ![Buyer reply](docs/screenshots/buyer-reply.png) | ![Partner email](docs/screenshots/partner-email.png) |

| Community that bans promotion | Approval queue | Mobile |
|---|---|---|
| ![No promotion](docs/screenshots/no-promotion.png) | ![Queue](docs/screenshots/queue.png) | ![Mobile](docs/screenshots/mobile.png) |

## Live data vs sample data

| Part | With no keys (the free demo) | With keys |
|---|---|---|
| Store reader, audit, profile, keyword plan | **Live** on any public website or Shopify store | Same |
| Buyer posts | Fictional sample posts for the 3 sample stores | Real public Reddit posts from the last month, plus each community's rules (`REDDIT_CLIENT_ID`, `REDDIT_CLIENT_SECRET`, read-only app access) |
| Partner businesses | Fictional businesses (`.example` domains) | Real businesses from Google results (`SERPER_API_KEY`) |
| Writer | Rule-based writer, grounded in the store's own pages | Claude or OpenAI (`ANTHROPIC_API_KEY` / `OPENAI_API_KEY`), checked by the same Reviewer |

When a live source isn't connected, the app says exactly which key is missing instead of inventing results. Search volumes are never shown, because they can't be known without a paid keyword data service.

## Responsible by design

- **Human in the loop.** Drafts go to an approval queue. The owner posts replies from their own account and sends emails from their own inbox. There is no auto-posting or auto-sending code.
- **No personal data collection.** Post authors' usernames aren't stored, and no personal email addresses are scraped. Partner leads link to the business's own website or contact page.
- **Safe URL fetching.** The guard allows only http(s) on ports 80/443. It resolves DNS and blocks private, loopback, link-local and metadata IPs (v4, v6 and v4-mapped), re-checks every redirect, times out after 8 s and caps downloads at 2 MB.
- **Rate limits** per IP on every endpoint that does work.

## API

Everything the app does is a JSON API, documented at `/docs` and in OpenAPI 3.1 at `/api/v1/openapi.json`.

```bash
curl -X POST https://YOUR-DEPLOYMENT/api/v1/run -H "content-type: application/json" -d '{"sample":"kettle-crane"}'
curl -X POST https://YOUR-DEPLOYMENT/api/v1/audit -H "content-type: application/json" -d '{"url":"mystore.com"}'
```

Errors always have the same shape (`{ "error": { "code", "message", "requestId" } }`), with codes such as `validation_error`, `blocked_url`, `unreachable` (422) and `rate_limited` (429 + `Retry-After`).

## Tech stack

Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 4, Zod, Vitest, Playwright, GitHub Actions. The page parsing is plain string parsing with no DOM library, and the server has no runtime dependencies beyond Next.js and Zod.

```
src/lib/reader/      url-guard (SSRF), html parser, store reader (Shopify feed, WooCommerce JSON-LD)
src/lib/agents/      auditor, profiler, keywords, buyers, partners, reviewer, ai, orchestrator
src/lib/sources/     reddit (app-only OAuth, read-only), serper
src/lib/samples/     3 fictional stores served through a fake fetch, sample posts and businesses
src/app/api/v1/      run, audit, samples, health, openapi.json
src/components/      workspace UI: overview, audit, keywords, buyers, partners, approval queue
```

The sample stores aren't special-cased. They're served to the real Reader agent through a fake `fetch`, so the demo runs exactly the same code as a live store.

## Run it locally

```bash
npm install
npm run dev          # http://localhost:3000
```

## Tests

```bash
npm run lint && npm run typecheck
npm test             # 95 unit and API tests
npm run build && npm run test:e2e   # 10 browser tests
```

- **Unit tests** cover the SSRF guard (private IPs, DNS rebinding, redirects to metadata IPs), the page parser, the reader's size cap and errors, every planted audit problem, robots.txt parsing, term extraction, keyword coverage, intent scoring, community-rule detection, every reviewer rule, partner scoring, the CAN-SPAM checks and the CSV formula guard.
- **Live-mode tests** run with mocked Reddit, Serper and Claude APIs. They check read-only OAuth, filtering of locked and NSFW threads, removal of directory sites, the AI revision loop (a spammy draft gets sent back and rewritten) and the fallback when the AI returns junk.
- **End-to-end tests** in a real browser use a local fake Shopify store, so the Reader is tested over real HTTP.

## Deploy

1. Push to GitHub and import the repo in Vercel. No settings are needed.
2. Optional: add the keys from `.env.example` in Vercel → Settings → Environment Variables to switch on live buyer posts, live partners and the AI writer. Set a monthly spending limit with each provider first.

## Known limits

- The reader reads up to about 7 pages per run (home, 3–4 products, a collection, a blog). That's enough to find site-wide problems, but it isn't a full crawl.
- Sites that block bots, require a password or render everything with JavaScript return little or no content. The app reports this instead of guessing.
- Rate limits are counted per server instance, which is fine for a demo but not for heavy production use.
- The rule-based writer is deliberately plain and reuses the store's own advice. The AI writer produces more natural replies.

> Portfolio project by Hamail Khan. Every sample store, post and business is fictional.
