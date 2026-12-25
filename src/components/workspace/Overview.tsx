import type { AuditCategory, RunResult } from "@/lib/types";
import { Badge, card } from "../ui";

const CAT_LABEL: Record<AuditCategory, string> = { findability: "Findability (SEO)", "product-pages": "Product pages", trust: "Trust and conversion", technical: "Technical" };
const AGENT_ICON: Record<string, string> = { reader: "🔎", auditor: "🩺", profiler: "🏷️", keywords: "🧭", buyers: "🙋", replier: "💬", partners: "🤝", emailer: "✉️", reviewer: "🛡️" };

export function ScoreRing({ score, grade }: { score: number; grade: string }) {
  const r = 42;
  const c = 2 * Math.PI * r;
  const color = score >= 70 ? "#047857" : score >= 45 ? "#d97706" : "#e11d48";
  return (
    <svg viewBox="0 0 100 100" className="h-32 w-32" role="img" aria-label={`Store score ${score} out of 100, grade ${grade}`}>
      <circle cx="50" cy="50" r={r} fill="none" stroke="#e2e8f0" strokeWidth="9" />
      <circle cx="50" cy="50" r={r} fill="none" stroke={color} strokeWidth="9" strokeLinecap="round" strokeDasharray={`${(score / 100) * c} ${c}`} transform="rotate(-90 50 50)" />
      <text x="50" y="50" textAnchor="middle" fontSize="24" fontWeight="700" fill="#0f172a">
        {score}
      </text>
      <text x="50" y="67" textAnchor="middle" fontSize="11" fill="#64748b">
        grade {grade}
      </text>
    </svg>
  );
}

export function Overview({ r, go }: { r: RunResult; go: (tab: string) => void }) {
  const hot = r.buyers.filter((b) => b.tier === "hot").length;
  const warm = r.buyers.filter((b) => b.tier === "warm").length;
  const gaps = r.keywords.filter((k) => k.coverage !== "covered").length;
  const serious = r.audit.issues.filter((i) => i.severity === "critical" || i.severity === "high");
  const tiles = [
    { label: "Serious problems", value: serious.length, tab: "audit", hint: "hidden from Google, thin pages, no reviews…" },
    { label: "Buyer searches you're missing", value: gaps, tab: "keywords", hint: "no page is built for them yet" },
    { label: "People asking to buy", value: hot + warm, tab: "buyers", hint: r.modes.posts === "none" ? "connect Reddit to search live" : `${hot} hot, ${warm} warm` },
    { label: "Businesses to partner with", value: r.partners.filter((p) => p.draft).length, tab: "partners", hint: r.modes.businesses === "none" ? "connect a search API" : "drafted emails ready" },
  ];
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
      <div className="space-y-6">
        <section className={`${card} flex flex-wrap items-center gap-6 p-5`}>
          <ScoreRing score={r.audit.score} grade={r.audit.grade} />
          <div className="min-w-56 flex-1 space-y-2">
            {(Object.keys(CAT_LABEL) as AuditCategory[]).map((c) => (
              <div key={c}>
                <div className="flex justify-between text-xs text-slate-600">
                  <span>{CAT_LABEL[c]}</span>
                  <span>{r.audit.categoryScores[c]}</span>
                </div>
                <div className="mt-1 h-2 rounded-full bg-slate-100">
                  <div className={`h-2 rounded-full ${r.audit.categoryScores[c] >= 70 ? "bg-emerald-600" : r.audit.categoryScores[c] >= 45 ? "bg-amber-500" : "bg-rose-500"}`} style={{ width: `${Math.max(4, r.audit.categoryScores[c])}%` }} />
                </div>
              </div>
            ))}
          </div>
        </section>
        <div className="grid grid-cols-2 gap-3">
          {tiles.map((t) => (
            <button key={t.label} type="button" onClick={() => go(t.tab)} className={`${card} p-4 text-left transition hover:border-emerald-400`}>
              <div className="text-3xl font-bold text-slate-900">{t.value}</div>
              <div className="mt-1 text-sm font-semibold text-slate-800">{t.label}</div>
              <div className="text-xs text-slate-500">{t.hint}</div>
            </button>
          ))}
        </div>
        <section className={`${card} p-5`}>
          <h3 className="font-semibold text-slate-900">Fix these first</h3>
          <ol className="mt-3 space-y-3">
            {r.audit.issues.slice(0, 3).map((i, n) => (
              <li key={i.id} className="flex gap-3">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-slate-900 text-xs font-bold text-white">{n + 1}</span>
                <div>
                  <div className="text-sm font-semibold text-slate-900">{i.title}</div>
                  <div className="text-sm text-slate-600">{i.fix}</div>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>
      <section className={`${card} p-5`} data-testid="agent-trace">
        <h3 className="font-semibold text-slate-900">What the agents did</h3>
        <ol className="mt-4 space-y-4">
          {r.steps.map((s) => (
            <li key={s.agent} className="flex gap-3">
              <span className="text-xl" aria-hidden="true">
                {AGENT_ICON[s.agent]}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-slate-900">{s.label}</span>
                  <Badge tone={s.mode === "live" ? "green" : s.mode === "sample" ? "blue" : s.mode === "ai" ? "violet" : s.mode === "skipped" ? "amber" : "slate"}>{s.mode === "rules" ? "rules" : s.mode === "ai" ? "AI" : s.mode}</Badge>
                  <span className="text-xs text-slate-400">{s.ms < 1000 ? `${s.ms} ms` : `${(s.ms / 1000).toFixed(1)} s`}</span>
                </div>
                <p className="text-sm text-slate-600">{s.detail}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
