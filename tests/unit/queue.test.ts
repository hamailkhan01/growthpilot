import { describe, expect, it } from "vitest";
import { toCsv, type QueueItem } from "@/lib/queue";

describe("approval queue CSV", () => {
  it("quotes every cell and neutralises spreadsheet formulas", () => {
    const item: QueueItem = { id: "1", kind: "email", store: "s", title: '=HYPERLINK("x")', target: "Leeds", url: "https://x.example", subject: "Hi, there", text: 'Line 1\nSaid "hi"', status: "approved", approvedAt: "2026-12-25T00:00:00Z" };
    const csv = toCsv([item]);
    expect(csv.split("\r\n")[0]).toBe('"type","status","where","title","link","subject","text","approved_at","sent_at"');
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
    expect(csv).toContain('"Line 1\nSaid ""hi"""');
  });
});
