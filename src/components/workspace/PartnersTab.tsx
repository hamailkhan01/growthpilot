"use client";

import { useCallback } from "react";
import { reviewEmail } from "@/lib/agents/reviewer";
import { hostOf } from "@/lib/format";
import { queue, type QueueItem } from "@/lib/queue";
import type { PartnerLead, RunResult, Sender } from "@/lib/types";
import { Badge, card } from "../ui";
import { DraftEditor } from "./DraftEditor";

function Partner({ lead, r, sender, approved }: { lead: PartnerLead; r: RunResult; sender: Sender; approved: boolean }) {
  const review = useCallback((text: string, subject?: string) => reviewEmail(subject ?? "", text, sender, lead.business), [sender, lead.business]);
  const b = lead.business;
  return (
    <li className={`${card} p-5`} data-testid="partner-lead">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-semibold text-slate-900">{b.name}</h3>
        <Badge>{lead.partnerType}</Badge>
        {b.source === "sample" && <Badge tone="blue">sample business</Badge>}
        <span className="ml-auto">
          <Badge tone={lead.score >= 70 ? "green" : lead.score >= 40 ? "amber" : "slate"}>fit {lead.score}/100</Badge>
        </span>
      </div>
      <p className="mt-1 text-xs text-slate-500">
        {b.location} · {hostOf(b.url)}
      </p>
      <p className="mt-2 text-sm text-slate-600">{b.snippet}</p>
      <ul className="mt-2 flex flex-wrap gap-1">
        {lead.reasons.map((x) => (
          <li key={x}>
            <Badge tone={/chain/i.test(x) ? "red" : "slate"}>{x}</Badge>
          </li>
        ))}
      </ul>
      {lead.draft ? (
        <DraftEditor
          testId="email-draft"
          draft={lead.draft}
          review={review}
          approved={approved}
          openUrl={b.source === "sample" ? undefined : b.contactUrl ?? b.url}
          openLabel={b.contactUrl ? "Open their contact page" : "Open their website"}
          note="Send it from your own email to the address on their contact page. GrowthPilot doesn't collect personal email addresses."
          onApprove={(text, subject) =>
            queue.upsert({ id: `email:${b.id}`, kind: "email", store: r.store.origin, title: b.name, target: b.location, url: b.contactUrl ?? b.url, subject, text, status: "approved", approvedAt: new Date().toISOString() })
          }
        />
      ) : (
        <p className="mt-3 text-sm text-slate-500">Not worth emailing: big chains buy centrally and rarely answer cold emails.</p>
      )}
    </li>
  );
}

export function PartnersTab({ r, items }: { r: RunResult; items: QueueItem[] }) {
  const approved = new Set(items.map((i) => i.id));
  if (r.modes.businesses === "none")
    return (
      <div className={`${card} p-6 text-sm text-slate-600`} data-testid="partners-empty">
        <h3 className="font-semibold text-slate-900">Live business search isn&apos;t connected</h3>
        <p className="mt-2">This agent searches Google for businesses that could stock, resell or bulk-buy your products (for this store: {r.profile.terms[0] ?? "your products"}). It needs a search API key (SERPER_API_KEY) on the server. Run a sample store to see what it finds.</p>
      </div>
    );
  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">{r.modes.businesses === "sample" ? "Sample businesses (fictional, .example domains). " : "Businesses found on Google. "}Ranked by fit: type, distance and growth signals from their own description.</p>
      <ul className="space-y-4">
        {r.partners.map((p) => (
          <Partner key={p.business.id} lead={p} r={r} sender={r.sender} approved={approved.has(`email:${p.business.id}`)} />
        ))}
      </ul>
    </div>
  );
}
