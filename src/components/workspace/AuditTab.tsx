import type { Audit, Severity } from "@/lib/types";
import { Badge, card, type Tone } from "../ui";

export const SEV_TONE: Record<Severity, Tone> = { critical: "red", high: "orange", medium: "amber", low: "slate" };
const CAT: Record<string, string> = { findability: "Findability", "product-pages": "Product pages", trust: "Trust", technical: "Technical" };

export function AuditTab({ audit }: { audit: Audit }) {
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
      <ul className="space-y-3" data-testid="audit-issues">
        {audit.issues.map((i) => (
          <li key={i.id} className={`${card} p-5`} data-issue={i.id}>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={SEV_TONE[i.severity]}>{i.severity}</Badge>
              <Badge>{CAT[i.category]}</Badge>
            </div>
            <h3 className="mt-2 font-semibold text-slate-900">{i.title}</h3>
            <p className="mt-1 text-sm text-slate-600">{i.why}</p>
            <p className="mt-2 text-sm">
              <span className="font-semibold text-emerald-800">Fix: </span>
              <span className="text-slate-700">{i.fix}</span>
            </p>
            {i.evidence.length > 0 && (
              <details className="mt-2 text-sm">
                <summary className="cursor-pointer text-slate-500">Evidence ({i.evidence.length})</summary>
                <ul className="mt-1 space-y-1">
                  {i.evidence.map((e) => (
                    <li key={e} className="break-words rounded bg-slate-50 px-2 py-1 font-mono text-xs text-slate-600">
                      {e}
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </li>
        ))}
        {!audit.issues.length && <li className={`${card} p-5 text-sm text-slate-600`}>No problems found on the pages read.</li>}
      </ul>
      <aside className={`${card} h-fit p-5`}>
        <h3 className="font-semibold text-slate-900">Passed checks</h3>
        <ul className="mt-2 space-y-1 text-sm text-emerald-800">
          {audit.passed.map((p) => (
            <li key={p}>✓ {p}</li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
