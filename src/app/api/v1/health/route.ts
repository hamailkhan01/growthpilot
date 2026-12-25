import { aiMode } from "@/lib/agents/ai";
import { api, preflight } from "@/lib/api";
import { redditConfigured } from "@/lib/sources/reddit";
import { serperConfigured } from "@/lib/sources/serper";

export const dynamic = "force-dynamic";

/** Which live sources are connected. Never returns key values. */
export const GET = api(async () => ({
  status: "ok",
  writer: aiMode(process.env),
  buyerPosts: redditConfigured(process.env) ? "reddit" : "samples only",
  businesses: serperConfigured(process.env) ? "serper" : "samples only",
  storeReader: "live",
}));
export const OPTIONS = preflight;
