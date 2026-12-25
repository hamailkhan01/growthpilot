import { api, preflight } from "@/lib/api";
import { SAMPLE_STORES } from "@/lib/samples/stores";

export const GET = api(async () => SAMPLE_STORES.map((s) => ({ id: s.id, name: s.label, url: `https://${s.host}`, description: s.blurb })));
export const OPTIONS = preflight;
