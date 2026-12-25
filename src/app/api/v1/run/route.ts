import { runAgent } from "@/lib/agents/orchestrator";
import { api, preflight, readJson } from "@/lib/api";
import { RunSchema } from "@/lib/schemas";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Runs every agent on one store and returns the audit, keyword plan, buyer posts and partner leads with drafts. */
export const POST = api(async (req) => runAgent(RunSchema.parse(await readJson(req))), { limit: 10, bucket: "run" });
export const OPTIONS = preflight;
