"use client";

import { useState } from "react";
import type { KeywordIdea } from "@/lib/types";
import { Badge, btnSecondary, card, type Tone } from "../ui";

const COVER: Record<KeywordIdea["coverage"], { tone: Tone; label: string }> = { gap: { tone: "red", label: "No page" }, partial: { tone: "amber", label: "Mentioned only" }, covered: { tone: "green", label: "Covered" } };
const PRIORITY: Record<KeywordIdea["priority"], Tone> = { high: "orange", medium: "amber", low: "slate" };

function brief(k: KeywordIdea) {
  return `Target search: ${k.keyword}\nPage type: ${k.pageType}\nTitle: ${k.suggestedTitle}\nMeta description: ${k.suggestedMeta}\n${k.outline.length ? `Outline:\n${k.outline.map((o) => `- ${o}`).join("\n")}\n` : ""}What to do: ${k.action}`;
}

export function KeywordsTab({ keywords }: { keywords: KeywordIdea[] }) {
  const [open, setOpen] = useState<string | null>(keywords.find((k) => k.priority === "high")?.keyword ?? null);
  const [copied, setCopied] = useState<string | null>(null);
  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">
        Searches buyers type for what you sell, built from your own catalog. Priority is based on buying intent and whether your site already has a page for it. Search volumes aren&apos;t shown, because they can&apos;t be known without a paid keyword data service.
      </p>
      <ul className={`${card} divide-y divide-slate-100`} data-testid="keywords">
        {keywords.map((k) => (
          <li key={k.keyword}>
            <button type="button" className="flex w-full flex-wrap items-center gap-3 px-4 py-3 text-left hover:bg-slate-50" onClick={() => setOpen(open === k.keyword ? null : k.keyword)} aria-expanded={open === k.keyword}>
              <span className="min-w-48 flex-1 font-medium text-slate-900">&ldquo;{k.keyword}&rdquo;</span>
              <Badge tone="blue">{k.intent}</Badge>
              <Badge tone={COVER[k.coverage].tone}>{COVER[k.coverage].label}</Badge>
              <Badge tone={PRIORITY[k.priority]}>{k.priority} priority</Badge>
            </button>
            {open === k.keyword && (
              <div className="space-y-2 bg-slate-50 px-4 pb-4 pt-2 text-sm" data-testid="keyword-brief">
                <p className="text-slate-700">{k.action}</p>
                <dl className="grid gap-1 sm:grid-cols-[120px_1fr]">
                  <dt className="font-semibold text-slate-500">Page title</dt>
                  <dd className="text-slate-800">{k.suggestedTitle}</dd>
                  <dt className="font-semibold text-slate-500">Meta</dt>
                  <dd className="text-slate-800">{k.suggestedMeta}</dd>
                  {k.outline.length > 0 && (
                    <>
                      <dt className="font-semibold text-slate-500">Outline</dt>
                      <dd>
                        <ol className="list-decimal pl-5 text-slate-800">
                          {k.outline.map((o) => (
                            <li key={o}>{o}</li>
                          ))}
                        </ol>
                      </dd>
                    </>
                  )}
                </dl>
                <button
                  type="button"
                  className={btnSecondary}
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(brief(k));
                      setCopied(k.keyword);
                    } catch {
                      setCopied(null);
                    }
                  }}
                >
                  {copied === k.keyword ? "Copied" : "Copy page brief"}
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
