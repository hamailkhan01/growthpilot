import { z } from "zod";
import type { BuyerLead, PartnerLead, Product, Sender, StoreProfile } from "../types";
import { forbidsLinks, forbidsPromotion, relevantTips } from "./buyers";

export type Env = Record<string, string | undefined>;
export type Mode = "anthropic" | "openai" | "rules";

export function aiMode(env: Env): Mode {
  const pref = env.AI_PROVIDER?.toLowerCase();
  if (pref === "openai" && env.OPENAI_API_KEY) return "openai";
  if (pref === "anthropic" && env.ANTHROPIC_API_KEY) return "anthropic";
  if (env.ANTHROPIC_API_KEY) return "anthropic";
  if (env.OPENAI_API_KEY) return "openai";
  return "rules";
}

export async function callModel(system: string, user: string, env: Env, f: typeof fetch = fetch): Promise<string> {
  const mode = aiMode(env);
  if (mode === "anthropic") {
    const res = await f("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": env.ANTHROPIC_API_KEY!, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: env.ANTHROPIC_MODEL || "claude-haiku-5-5", max_tokens: 900, system, messages: [{ role: "user", content: user }] }),
      signal: AbortSignal.timeout(25_000),
    });
    if (!res.ok) throw new Error(`anthropic ${res.status}`);
    const d = (await res.json()) as { content?: { type: string; text?: string }[] };
    return d.content?.find((b) => b.type === "text")?.text ?? "";
  }
  if (mode === "openai") {
    const res = await f("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${env.OPENAI_API_KEY}` },
      body: JSON.stringify({ model: env.OPENAI_MODEL || "gpt-4o-mini", response_format: { type: "json_object" }, messages: [{ role: "system", content: system }, { role: "user", content: user }] }),
      signal: AbortSignal.timeout(25_000),
    });
    if (!res.ok) throw new Error(`openai ${res.status}`);
    const d = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    return d.choices?.[0]?.message?.content ?? "";
  }
  throw new Error("No AI provider configured");
}

const json = (raw: string) => JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1));
const ReplySchema = z.object({ reply: z.string().min(40).max(1500) });
const EmailSchema = z.object({ subject: z.string().min(5).max(80), body: z.string().min(80).max(2000) });

const catalog = (products: Product[]) => products.map((p) => `- ${p.title}${p.price !== null ? ` (${p.price.toFixed(2)} ${p.currency})` : ""}: ${p.description.slice(0, 240)}`).join("\n");

/** AI reply writer. Facts come only from the store's pages and catalog; the Reviewer checks every draft afterwards. */
export async function replyWithAI(lead: Omit<BuyerLead, "draft">, profile: StoreProfile, products: Product[], feedback: string[], env: Env, f?: typeof fetch): Promise<string> {
  const noPromo = forbidsPromotion(lead.post.rules);
  const suggested = products.filter((p) => lead.suggestedProducts.some((s) => s.title === p.title));
  const system = `You help a small store owner reply to a public forum post. Be genuinely helpful first: answer the question in 2-4 plain sentences, using the STORE ADVICE where it fits. ${
    noPromo
      ? "This community bans self-promotion: do NOT mention the store or its products at all."
      : `Then, only if a SUGGESTED PRODUCT truly fits, mention it once with a clear disclosure such as "Full disclosure: I run ${profile.name}". Use only facts and prices from the catalog lines.`
  }
Never pretend to be a customer or a neutral outsider. No links${forbidsLinks(lead.post.rules) ? "" : " (offer to share one instead)"}. No hype, no exclamation marks, no "buy now". Under 150 words. Write like a friendly person, not a brand.
Reply with JSON: {"reply": string}.`;
  const user = `POST in ${lead.post.community}: "${lead.post.title}"\n${lead.post.body}\n\nCOMMUNITY RULES: ${lead.post.rules ?? "not available"}\n\nSTORE: ${profile.name}${profile.location ? `, ${profile.location}` : ""}\nSTORE ADVICE:\n${relevantTips(lead.post, profile, 4).map((t) => `- ${t}`).join("\n") || "- none"}\nSUGGESTED PRODUCTS:\n${catalog(suggested) || "- none"}${
    feedback.length ? `\n\nREVIEWER FEEDBACK ON YOUR LAST DRAFT (fix all of it):\n- ${feedback.join("\n- ")}` : ""
  }`;
  return ReplySchema.parse(json(await callModel(system, user, env, f))).reply.trim();
}

/** AI email writer for partners: short, specific, honest. The sender block and opt-out are appended in code. */
export async function emailWithAI(lead: Omit<PartnerLead, "draft">, angle: string, ask: string, profile: StoreProfile, sender: Sender, feedback: string[], env: Env, f?: typeof fetch): Promise<{ subject: string; body: string }> {
  const system = `You write short, honest B2B emails from a small store owner to a local business (under 110 words before the signature). Open with one specific, true observation taken only from the BUSINESS DESCRIPTION. Then one sentence about the store using only STORE FACTS, then the ASK as a question. No hype, no fake familiarity, no "Re:" subjects, no exclamation marks.
Reply with JSON: {"subject": string (max 55 chars), "body": string (greeting through the question; no signature)}.`;
  const user = `BUSINESS: ${lead.business.name} (${lead.business.location})\nBUSINESS DESCRIPTION: ${lead.business.snippet}\nPARTNER TYPE: ${lead.partnerType}\nSTORE FACTS: ${profile.name}${profile.location ? ` in ${profile.location}` : ""} sells ${profile.terms.slice(0, 3).join(", ")}; ${angle}.\nASK: ${ask}\nSENDER FIRST NAME: ${(sender.name || "the owner").split(" ")[0]}${
    feedback.length ? `\n\nREVIEWER FEEDBACK ON YOUR LAST DRAFT (fix all of it):\n- ${feedback.join("\n- ")}` : ""
  }`;
  return EmailSchema.parse(json(await callModel(system, user, env, f)));
}
