import { analyzeStore } from "@/lib/agents/orchestrator";
import { api, preflight, readJson } from "@/lib/api";
import { AuditSchema } from "@/lib/schemas";

export const runtime = "nodejs";
export const maxDuration = 30;

/** Reads a store and returns the audit, store profile and keyword plan (no outreach). */
export const POST = api(async (req) => analyzeStore(AuditSchema.parse(await readJson(req))), { limit: 20, bucket: "audit" });
export const OPTIONS = preflight;
