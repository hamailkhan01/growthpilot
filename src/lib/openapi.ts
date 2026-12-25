export function openapi(serverUrl: string) {
  const err = { $ref: "#/components/schemas/Error" };
  const store = { url: { type: "string", example: "https://mystore.com" }, sample: { type: "string", enum: ["kettle-crane", "pawsome-threads", "lumen-desk"] } };
  const errors = {
    "400": { description: "Invalid body or blocked address", content: { "application/json": { schema: err } } },
    "422": { description: "The store couldn't be read (down, blocking bots or password-protected)", content: { "application/json": { schema: err } } },
    "429": { description: "Rate limited; see Retry-After", content: { "application/json": { schema: err } } },
  };
  return {
    openapi: "3.1.0",
    info: {
      title: "GrowthPilot API",
      version: "1.0.0",
      description:
        "AI growth agent for websites and Shopify stores. It audits why a store gets no traffic, plans the searches buyers type, finds public posts from people asking for what the store sells and businesses that could stock it, and drafts replies and emails. Every draft passes a compliance reviewer and nothing is posted or sent automatically. Requests are rate-limited per IP.",
    },
    servers: [{ url: serverUrl }],
    paths: {
      "/api/v1/run": {
        post: {
          summary: "Run every agent on a store",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    ...store,
                    sender: { type: "object", description: "Used in partner emails. Name and postal address are legally required in commercial email.", properties: { name: { type: "string" }, storeName: { type: "string" }, email: { type: "string" }, address: { type: "string" } } },
                    maxRevisions: { type: "integer", minimum: 0, maximum: 3, default: 2, description: "How many times the reviewer may send an AI draft back" },
                  },
                },
                example: { sample: "kettle-crane" },
              },
            },
          },
          responses: { "200": { description: "Audit, keywords, buyers, partners and the agent trace", content: { "application/json": { schema: { type: "object", properties: { data: { $ref: "#/components/schemas/RunResult" } } } } } }, ...errors },
        },
      },
      "/api/v1/audit": {
        post: {
          summary: "Audit a store and plan keywords (no outreach)",
          requestBody: { required: true, content: { "application/json": { schema: { type: "object", properties: store }, example: { url: "https://mystore.com" } } } },
          responses: { "200": { description: "Store snapshot, audit, profile and keyword plan" }, ...errors },
        },
      },
      "/api/v1/samples": { get: { summary: "List the sample stores", responses: { "200": { description: "Sample stores" } } } },
      "/api/v1/health": { get: { summary: "Which live sources are connected", responses: { "200": { description: "Status" } } } },
    },
    components: {
      schemas: {
        Error: { type: "object", properties: { error: { type: "object", properties: { code: { type: "string" }, message: { type: "string" }, requestId: { type: "string" }, details: {} } } } },
        Check: { type: "object", properties: { id: { type: "string" }, ok: { type: "boolean" }, message: { type: "string" } } },
        Draft: { type: "object", properties: { text: { type: "string" }, subject: { type: "string" }, checks: { type: "array", items: { $ref: "#/components/schemas/Check" } }, approvedByReviewer: { type: "boolean" }, revisions: { type: "integer" }, mentionsStore: { type: "boolean" } } },
        RunResult: {
          type: "object",
          properties: {
            store: { type: "object", description: "What the Reader agent fetched: pages, products, platform" },
            audit: { type: "object", properties: { score: { type: "integer" }, grade: { type: "string" }, issues: { type: "array", items: { type: "object", properties: { id: { type: "string" }, category: { type: "string" }, severity: { type: "string", enum: ["critical", "high", "medium", "low"] }, title: { type: "string" }, why: { type: "string" }, fix: { type: "string" }, evidence: { type: "array", items: { type: "string" } } } } } } },
            profile: { type: "object", description: "Search terms, audience, location and price range" },
            keywords: { type: "array", items: { type: "object", properties: { keyword: { type: "string" }, intent: { type: "string" }, coverage: { type: "string", enum: ["covered", "partial", "gap"] }, priority: { type: "string" }, action: { type: "string" }, suggestedTitle: { type: "string" }, suggestedMeta: { type: "string" }, outline: { type: "array", items: { type: "string" } } } } },
            buyers: { type: "array", items: { type: "object", properties: { post: { type: "object" }, score: { type: "integer" }, tier: { type: "string", enum: ["hot", "warm", "cold"] }, reasons: { type: "array", items: { type: "string" } }, draft: { $ref: "#/components/schemas/Draft" } } } },
            partners: { type: "array", items: { type: "object", properties: { business: { type: "object" }, partnerType: { type: "string" }, score: { type: "integer" }, reasons: { type: "array", items: { type: "string" } }, draft: { $ref: "#/components/schemas/Draft" } } } },
            steps: { type: "array", items: { type: "object", properties: { agent: { type: "string" }, label: { type: "string" }, detail: { type: "string" }, ms: { type: "integer" }, mode: { type: "string" } } } },
            modes: { type: "object", properties: { ai: { type: "string" }, posts: { type: "string" }, businesses: { type: "string" } } },
            notes: { type: "array", items: { type: "string" } },
          },
        },
      },
    },
  };
}
