import { beforeEach, describe, expect, it } from "vitest";
import { POST as audit } from "@/app/api/v1/audit/route";
import { GET as health } from "@/app/api/v1/health/route";
import { GET as openapi } from "@/app/api/v1/openapi.json/route";
import { POST as run } from "@/app/api/v1/run/route";
import { GET as samples } from "@/app/api/v1/samples/route";
import { resetRateLimits } from "@/lib/api";

const req = (body: unknown, headers: Record<string, string> = {}) => new Request("http://localhost/api/v1/run", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.7", ...headers }, body: typeof body === "string" ? body : JSON.stringify(body) });

beforeEach(() => resetRateLimits());

describe("API", () => {
  it("runs a sample store end to end", async () => {
    const res = await run(req({ sample: "pawsome-threads" }));
    expect(res.status).toBe(200);
    expect(res.headers.get("x-request-id")).toMatch(/^req_/);
    const { data } = await res.json();
    expect(data.store.name).toBe("Pawsome Threads");
    expect(data.buyers.filter((b: { tier: string }) => b.tier === "hot").length).toBeGreaterThan(2);
    expect(data.steps.map((s: { agent: string }) => s.agent)).toEqual(["reader", "auditor", "profiler", "keywords", "buyers", "replier", "partners", "emailer", "reviewer"]);
    expect(data.store.pages[0].text).toBeUndefined();
  });
  it("treats a sample store's domain like the sample", async () => {
    const { data } = await (await run(req({ url: "https://lumendesk.example/shop/" }))).json();
    expect(data.store.source).toBe("sample");
  });
  it("validates the body", async () => {
    const res = await run(req({}));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatchObject({ code: "validation_error", details: [{ path: "url" }] });
    expect((await run(req("{oops"))).status).toBe(400);
    expect((await run(req({ sample: "nope" }))).status).toBe(400);
    expect((await run(new Request("http://localhost/api/v1/run", { method: "POST", body: "{}" }))).status).toBe(415);
  });
  it("refuses private addresses", async () => {
    const res = await run(req({ url: "http://169.254.169.254/latest/meta-data" }));
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("blocked_url");
  });
  it("rate-limits per IP with Retry-After", async () => {
    for (let i = 0; i < 10; i++) expect((await run(req({ sample: "kettle-crane" }))).status).toBe(200);
    const res = await run(req({ sample: "kettle-crane" }));
    expect(res.status).toBe(429);
    expect(Number(res.headers.get("retry-after"))).toBeGreaterThan(0);
    expect((await run(req({ sample: "kettle-crane" }, { "x-forwarded-for": "198.51.100.2" }))).status).toBe(200);
  });
  it("audits without outreach", async () => {
    const res = await audit(new Request("http://localhost/api/v1/audit", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ sample: "kettle-crane" }) }));
    const { data } = await res.json();
    expect(Object.keys(data).sort()).toEqual(["audit", "keywords", "profile", "store"]);
  });
  it("reports which sources are live without exposing keys", async () => {
    const body = JSON.stringify(await (await health(new Request("http://localhost/api/v1/health"))).json());
    expect(body).toContain('"storeReader":"live"');
    expect(body).not.toMatch(/sk-|secret/i);
  });
  it("lists samples and serves the OpenAPI document", async () => {
    expect((await (await samples(new Request("http://localhost/api/v1/samples"))).json()).data).toHaveLength(3);
    const spec = await openapi(new Request("https://gp.example/api/v1/openapi.json")).json();
    expect(spec.openapi).toBe("3.1.0");
    expect(spec.servers[0].url).toBe("https://gp.example");
    expect(Object.keys(spec.paths)).toEqual(expect.arrayContaining(["/api/v1/run", "/api/v1/audit"]));
  });
});
