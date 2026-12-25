"use client";

import { ago } from "@/lib/format";
import { queue, toCsv, type QueueItem } from "@/lib/queue";
import { Badge, btnGhost, btnSecondary, card } from "../ui";

export function QueueTab({ items, store }: { items: QueueItem[]; store: string }) {
  const download = () => {
    const blob = new Blob([toCsv(items)], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "growthpilot-outreach.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  };
  if (!items.length)
    return (
      <div className={`${card} p-6 text-sm text-slate-600`} data-testid="queue-empty">
        <h3 className="font-semibold text-slate-900">Nothing approved yet</h3>
        <p className="mt-2">Approve replies in the Buyers tab and emails in the Partners tab. They collect here so you can post or send them one by one and keep track of what&apos;s done. They&apos;re saved in this browser only.</p>
      </div>
    );
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="mr-auto text-sm text-slate-600">
          {items.filter((i) => i.status === "approved").length} to send, {items.filter((i) => i.status === "sent").length} done. Saved in this browser.
        </p>
        <button type="button" className={btnSecondary} onClick={download}>
          Export CSV
        </button>
        <button type="button" className={btnGhost} onClick={() => queue.clear(store)}>
          Clear
        </button>
      </div>
      <ul className="space-y-3" data-testid="queue">
        {items.map((i) => (
          <li key={i.id} className={`${card} p-4`} data-testid="queue-item" data-status={i.status}>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={i.kind === "reply" ? "violet" : "blue"}>{i.kind === "reply" ? "Reply" : "Email"}</Badge>
              <span className="font-semibold text-slate-900">{i.title}</span>
              <span className="text-xs text-slate-500">{i.target}</span>
              <span className="ml-auto">
                <Badge tone={i.status === "sent" ? "green" : "amber"}>{i.status === "sent" ? `done ${i.sentAt ? ago(i.sentAt) : ""}` : `approved ${ago(i.approvedAt)}`}</Badge>
              </span>
            </div>
            {i.subject && <p className="mt-2 text-sm font-medium text-slate-800">Subject: {i.subject}</p>}
            <p className="mt-1 whitespace-pre-line text-sm text-slate-600">{i.text}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className={btnSecondary} onClick={() => navigator.clipboard?.writeText(i.subject ? `Subject: ${i.subject}\n\n${i.text}` : i.text).catch(() => undefined)}>
                Copy
              </button>
              {!/\.example\b|sample_/.test(i.url) && (
                <a className={btnSecondary} href={i.url} target="_blank" rel="noopener noreferrer">
                  Open ↗
                </a>
              )}
              {i.status === "approved" && (
                <button type="button" className={btnSecondary} onClick={() => queue.markSent(i.id)}>
                  Mark as {i.kind === "reply" ? "posted" : "sent"}
                </button>
              )}
              <button type="button" className={btnGhost} onClick={() => queue.remove(i.id)}>
                Remove
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
