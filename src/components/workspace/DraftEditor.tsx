"use client";

import { useMemo, useState } from "react";
import type { Check, Draft } from "@/lib/types";
import { btnPrimary, btnSecondary, input } from "../ui";

interface Props {
  testId: string;
  draft: Draft;
  review: (text: string, subject?: string) => Check[];
  approved: boolean;
  onApprove: (text: string, subject?: string) => void;
  openUrl?: string;
  openLabel?: string;
  note?: string;
}

/** Editable draft with the Reviewer's checks re-run live on every edit. Approval is blocked while a check fails. */
export function DraftEditor({ testId, draft, review, approved, onApprove, openUrl, openLabel, note }: Props) {
  const [text, setText] = useState(draft.text);
  const [subject, setSubject] = useState(draft.subject);
  const [copied, setCopied] = useState(false);
  const checks = useMemo(() => review(text, subject), [review, text, subject]);
  const failing = checks.filter((c) => !c.ok);
  const edited = text !== draft.text || subject !== draft.subject;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(subject ? `Subject: ${subject}\n\n${text}` : text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3" data-testid={testId}>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span className="font-semibold uppercase tracking-wide">Draft {subject !== undefined ? "email" : "reply"}{edited ? " (edited)" : ""}</span>
        {draft.revisions > 0 && <span>Rewritten {draft.revisions}× after review</span>}
      </div>
      {subject !== undefined && (
        <label className="mb-2 block text-xs font-medium text-slate-600">
          Subject
          <input className={`${input} mt-1`} value={subject} onChange={(e) => setSubject(e.target.value)} aria-label="Email subject" />
        </label>
      )}
      <textarea className={`${input} min-h-40 font-[inherit] leading-relaxed`} value={text} onChange={(e) => setText(e.target.value)} aria-label="Draft text" rows={subject !== undefined ? 15 : 7} />
      {note && <p className="mt-2 text-xs text-slate-500">{note}</p>}
      <ul className="mt-3 grid gap-1 text-xs sm:grid-cols-2" aria-label="Reviewer checks">
        {checks.map((c) => (
          <li key={c.id} className={c.ok ? "text-emerald-700" : "font-semibold text-rose-700"} data-check={c.id} data-ok={c.ok}>
            {c.ok ? "✓" : "✗"} {c.message}
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" className={btnPrimary} disabled={failing.length > 0 || (approved && !edited)} onClick={() => onApprove(text, subject)}>
          {approved && !edited ? "Approved ✓" : approved ? "Save changes" : "Approve"}
        </button>
        <button type="button" className={btnSecondary} onClick={copy}>
          {copied ? "Copied" : "Copy"}
        </button>
        {openUrl && (
          <a className={btnSecondary} href={openUrl} target="_blank" rel="noopener noreferrer">
            {openLabel ?? "Open"} ↗
          </a>
        )}
        {failing.length > 0 && <span className="text-xs text-rose-700">Fix {failing.length === 1 ? "the failed check" : `${failing.length} failed checks`} to approve.</span>}
      </div>
    </div>
  );
}
