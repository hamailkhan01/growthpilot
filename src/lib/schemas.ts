import { z } from "zod";

const text = (max: number) => z.string().trim().max(max);

export const SenderSchema = z.object({ name: text(80), storeName: text(80), email: text(120), address: text(200) }).partial();

export const RunSchema = z
  .object({
    url: text(500).optional(),
    sample: text(40).optional(),
    sender: SenderSchema.optional(),
    maxRevisions: z.number().int().min(0).max(3).optional(),
  })
  .refine((b) => Boolean(b.url || b.sample), { message: "Send either a store url or a sample id", path: ["url"] });

export const AuditSchema = z.object({ url: text(500).optional(), sample: text(40).optional() }).refine((b) => Boolean(b.url || b.sample), { message: "Send either a store url or a sample id", path: ["url"] });
