"use client";

import { useCallback, useState } from "react";
import { reviewReply } from "@/lib/agents/reviewer";
import { ago, money } from "@/lib/format";
import { queue, type QueueItem } from "@/lib/queue";
import type { BuyerLead, RunResult } from "@/lib/types";
import { Badge, card } from "../ui";
import { DraftEditor } from "./DraftEditor";

const TIER = { hot: "red", warm: "amber", cold: "slate" } as const;

function Lead({ lead, r, approved }: { lead: BuyerLead; r: RunResult; approved: boolean }) {
  const review = useCallback((text: string) => reviewReply(text, lead.post, r.profile, r.store.products), [lead.post, r.profile, r.store.products]);
  const noPromo = lead.draft && !lead.draft.mentionsStore;
  return (
    <li className={`${card} p-5`} data-testid="buyer-lead" data-tier={lead.tier}>
      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
        <span className="font-semibold text-slate-700">{lead.post.community}</span>
        <span>·</span>
        <span>{ago(lead.post.createdAt)}</span>
        <span>·</span>
        <span>{lead.post.comments} replies</span>
        {lead.post.source === "sample" && <Badge tone="blue">sample post</Badge>}
        <span className="ml-auto">
          <Badge tone={TIER[lead.tier]}>
            {lead.tier} · {lead.score}/100
          </Badge>
        </span>
      </div>
      <h3 className="mt-2 font-semibold text-slate-900">{lead.post.title}</h3>
      <p className="mt-1 text-sm text-slate-600">{lead.post.body}</p>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-slate-500">Why this score</summary>
        <ul className="mt-1 list-disc space-y-0.5 pl-5 text-slate-600">
          {lead.reasons.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      </details>
      {lead.suggestedProducts.length > 0 && (
        <p className="mt-2 text-sm text-slate-600">
          <span className="font-semibold text-slate-700">Best match: </span>
          {lead.suggestedProducts.map((p) => `${p.title}${p.price !== null ? ` (${money(p.price)})` : ""}`).join(", ")}
        </p>
      )}
      {lead.draft && (
        <DraftEditor
          testId="reply-draft"
          draft={lead.draft}
          review={review}
          approved={approved}
          openUrl={lead.post.source === "sample" ? undefined : lead.post.url}
          openLabel="Open the post"
          note={noPromo ? "This community bans self-promotion, so the reply helps without mentioning your store. That still builds your name there." : "Post it yourself from your own account. Replies that help first get upvoted; pitches get removed."}
          onApprove={(text) =>
            queue.upsert({ id: `reply:${lead.post.id}`, kind: "reply", store: r.store.origin, title: lead.post.title, target: lead.post.community, url: lead.post.url, text, status: "approved", approvedAt: new Date().toISOString() })
          }
        />
      )}
    </li>
  );
}

export function BuyersTab({ r, items }: { r: RunResult; items: QueueItem[] }) {
  const [showCold, setShowCold] = useState(false);
  const active = r.buyers.filter((b) => b.tier !== "cold");
  const cold = r.buyers.filter((b) => b.tier === "cold");
  const approved = new Set(items.map((i) => i.id));
  if (r.modes.posts === "none")
    return (
      <div className={`${card} p-6 text-sm text-slate-600`} data-testid="buyers-empty">
        <h3 className="font-semibold text-slate-900">Live buyer search isn&apos;t connected</h3>
        <p className="mt-2">This agent searches public Reddit posts from the last month for people asking about {r.profile.terms.slice(0, 2).join(" or ") || "what you sell"}. It needs free Reddit API keys (REDDIT_CLIENT_ID and REDDIT_CLIENT_SECRET) set on the server. Run a sample store to see what it finds.</p>
      </div>
    );
  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">
        {r.modes.posts === "sample" ? "Sample posts (fictional) for this demo store. " : "Public posts from the last month. "}
        Sorted by buying intent. Edit any draft; the reviewer checks it again as you type.
      </p>
      <ul className="space-y-4">
        {active.map((l) => (
          <Lead key={l.post.id} lead={l} r={r} approved={approved.has(`reply:${l.post.id}`)} />
        ))}
      </ul>
      {!active.length && <p className={`${card} p-5 text-sm text-slate-600`}>No posts with buying intent were found this time.</p>}
      {cold.length > 0 && (
        <div className={`${card} p-4`}>
          <button type="button" className="text-sm font-semibold text-slate-700" onClick={() => setShowCold(!showCold)} aria-expanded={showCold}>
            {showCold ? "▾" : "▸"} {cold.length} related post{cold.length > 1 ? "s" : ""} not worth replying to
          </button>
          {showCold && (
            <ul className="mt-3 space-y-2 text-sm">
              {cold.map((l) => (
                <li key={l.post.id} className="text-slate-600">
                  <span className="font-medium text-slate-800">{l.post.title}</span> ({l.post.community}): {l.reasons.filter((x) => /Lower intent|Already has|Older/.test(x)).join("; ") || "low buying intent"}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
