"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { hostOf } from "@/lib/format";
import { useQueue } from "@/lib/queue";
import type { RunResult, Sender } from "@/lib/types";
import { Badge, btnPrimary, btnSecondary, card, input } from "../ui";
import { AuditTab } from "./AuditTab";
import { BuyersTab } from "./BuyersTab";
import { KeywordsTab } from "./KeywordsTab";
import { Overview } from "./Overview";
import { PartnersTab } from "./PartnersTab";
import { QueueTab } from "./QueueTab";

const SAMPLES = [
  { id: "kettle-crane", name: "Kettle & Crane", blurb: "Coffee roaster · Shopify" },
  { id: "pawsome-threads", name: "Pawsome Threads", blurb: "Dog sweaters · Shopify" },
  { id: "lumen-desk", name: "Lumen Desk Co.", blurb: "Standing desks · WooCommerce" },
];
const PROGRESS = ["Reading the store", "Auditing pages", "Working out what you sell", "Planning keywords", "Searching for buyers", "Drafting replies", "Finding partners", "Reviewing every draft"];
const SENDER_KEY = "growthpilot-sender-v1";
const EMPTY_SENDER: Sender = { name: "", storeName: "", email: "", address: "" };

type Tab = "overview" | "audit" | "keywords" | "buyers" | "partners" | "queue";

function loadSender(): Sender {
  try {
    return { ...EMPTY_SENDER, ...(JSON.parse(window.localStorage.getItem(SENDER_KEY) ?? "{}") as Partial<Sender>) };
  } catch {
    return EMPTY_SENDER;
  }
}

export function Workspace() {
  const [url, setUrl] = useState("");
  const [result, setResult] = useState<RunResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("overview");
  const [progress, setProgress] = useState(0);
  const [sender, setSender] = useState<Sender>(EMPTY_SENDER);
  const [showSettings, setShowSettings] = useState(false);
  const allItems = useQueue();
  const items = result ? allItems.filter((i) => i.store === result.store.origin) : [];
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  const run = useCallback(async (body: { url?: string; sample?: string }) => {
    setLoading(true);
    setError(null);
    setProgress(0);
    if (timer.current) clearInterval(timer.current);
    timer.current = setInterval(() => setProgress((p) => Math.min(PROGRESS.length - 1, p + 1)), 450);
    const params = new URLSearchParams(body.sample ? { sample: body.sample } : { url: body.url ?? "" });
    window.history.replaceState(null, "", `/app?${params}`);
    try {
      const stored = loadSender();
      const res = await fetch("/api/v1/run", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body.sample ? body : { ...body, sender: stored }) });
      const json = (await res.json()) as { data?: RunResult; error?: { message: string } };
      if (!res.ok || !json.data) throw new Error(json.error?.message ?? `Request failed (${res.status})`);
      setResult(json.data);
      setTab("overview");
      setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      if (timer.current) clearInterval(timer.current);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setSender(loadSender());
    const q = new URLSearchParams(window.location.search);
    const sample = q.get("sample");
    const u = q.get("url");
    if (sample) run({ sample });
    else if (u) {
      setUrl(u);
      run({ url: u });
    }
    document.documentElement.dataset.ready = "1";
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [run]);

  const saveSender = (next: Sender) => {
    setSender(next);
    try {
      window.localStorage.setItem(SENDER_KEY, JSON.stringify(next));
    } catch {
      // ignore: settings just won't persist
    }
  };

  const r = result;
  const tabs: { id: Tab; label: string; count?: number }[] = r
    ? [
        { id: "overview", label: "Overview" },
        { id: "audit", label: "Audit", count: r.audit.issues.length },
        { id: "keywords", label: "Keyword plan", count: r.keywords.length },
        { id: "buyers", label: "Buyers", count: r.buyers.filter((b) => b.tier !== "cold").length },
        { id: "partners", label: "Partners", count: r.partners.filter((p) => p.draft).length },
        { id: "queue", label: "Approval queue", count: items.length },
      ]
    : [];

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <section className={`${card} p-5`}>
        <h1 className="text-xl font-bold text-slate-900">Find the customers your store is missing</h1>
        <p className="mt-1 text-sm text-slate-600">Paste your website or Shopify store address. The audit reads your real pages; nothing is posted or sent.</p>
        <form
          className="mt-4 flex flex-col gap-2 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            if (url.trim()) run({ url: url.trim() });
          }}
        >
          <input className={input} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="mystore.com or mystore.myshopify.com" aria-label="Store address" inputMode="url" />
          <button className={`${btnPrimary} shrink-0`} disabled={loading || !url.trim()}>
            {loading ? "Running…" : "Run the agents"}
          </button>
        </form>
        <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-slate-500">Or try a sample store:</span>
          {SAMPLES.map((s) => (
            <button key={s.id} type="button" disabled={loading} onClick={() => run({ sample: s.id })} className="rounded-full border border-slate-300 bg-white px-3 py-1 text-slate-700 hover:border-emerald-500 hover:text-emerald-800 disabled:opacity-50" data-sample={s.id}>
              {s.name} <span className="text-slate-400">· {s.blurb}</span>
            </button>
          ))}
          <button type="button" className="ml-auto text-sm font-medium text-slate-600 hover:text-slate-900" onClick={() => setShowSettings(!showSettings)} aria-expanded={showSettings}>
            ⚙ Your details for emails
          </button>
        </div>
        {showSettings && (
          <div className="mt-4 grid gap-3 rounded-lg bg-slate-50 p-4 sm:grid-cols-2" data-testid="settings">
            <p className="text-xs text-slate-600 sm:col-span-2">Used to sign partner emails for your own store. Anti-spam law (CAN-SPAM in the US) requires your real name and a postal address in commercial email. Saved in this browser only. Sample stores use their own fictional details.</p>
            {(["name", "storeName", "email", "address"] as const).map((k) => (
              <label key={k} className="text-xs font-medium text-slate-600">
                {{ name: "Your name", storeName: "Store name", email: "Your email", address: "Business postal address" }[k]}
                <input className={`${input} mt-1`} value={sender[k]} onChange={(e) => saveSender({ ...sender, [k]: e.target.value })} />
              </label>
            ))}
          </div>
        )}
      </section>

      {loading && (
        <section className={`${card} mt-6 p-5`} aria-live="polite" data-testid="progress">
          <ol className="grid gap-2 sm:grid-cols-2">
            {PROGRESS.map((p, i) => (
              <li key={p} className={`flex items-center gap-2 text-sm ${i < progress ? "text-emerald-700" : i === progress ? "gp-pulse font-semibold text-slate-900" : "text-slate-400"}`}>
                <span aria-hidden="true">{i < progress ? "✓" : i === progress ? "●" : "○"}</span> {p}
              </li>
            ))}
          </ol>
        </section>
      )}

      {error && !loading && (
        <div className="mt-6 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800" role="alert" data-testid="run-error">
          <strong>Couldn&apos;t run the agents.</strong> {error}
        </div>
      )}

      {r && !loading && (
        <div ref={resultsRef} className="mt-6 scroll-mt-4" data-testid="results">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-2xl font-bold text-slate-900">{r.store.name}</h2>
            <span className="text-sm text-slate-500">{hostOf(r.store.url)}</span>
            <Badge tone={r.store.source === "sample" ? "blue" : "green"}>{r.store.source === "sample" ? "Sample store (fictional)" : "Live store"}</Badge>
            <Badge>{r.store.platform === "shopify" ? "Shopify" : r.store.platform === "woocommerce" ? "WooCommerce" : "Website"}</Badge>
            <Badge tone={r.modes.ai === "rules" ? "slate" : "violet"} title="Which writer drafted the replies and emails">
              Writer: {r.modes.ai === "rules" ? "rule-based (no AI key)" : r.modes.ai === "anthropic" ? "Claude" : "OpenAI"}
            </Badge>
          </div>
          {r.notes.map((n) => (
            <p key={n} className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
              {n}
            </p>
          ))}
          {r.store.warnings.map((w) => (
            <p key={w} className="mt-2 text-xs text-slate-500">
              Note: {w}
            </p>
          ))}
          <div className="mt-5 flex gap-1 overflow-x-auto border-b border-slate-200" role="tablist">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={`shrink-0 border-b-2 px-3 py-2 text-sm font-semibold ${tab === t.id ? "border-emerald-700 text-emerald-800" : "border-transparent text-slate-500 hover:text-slate-800"}`}
              >
                {t.label}
                {t.count !== undefined && <span className="ml-1.5 rounded-full bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">{t.count}</span>}
              </button>
            ))}
          </div>
          <div className="mt-6" role="tabpanel">
            {tab === "overview" && <Overview r={r} go={(t) => setTab(t as Tab)} />}
            {tab === "audit" && <AuditTab audit={r.audit} />}
            {tab === "keywords" && <KeywordsTab keywords={r.keywords} />}
            {tab === "buyers" && <BuyersTab r={r} items={items} />}
            {tab === "partners" && <PartnersTab r={r} items={items} />}
            {tab === "queue" && <QueueTab items={items} store={r.store.origin} />}
          </div>
          <div className="mt-8 flex justify-end">
            <button type="button" className={btnSecondary} onClick={() => run({ url: r.store.url })}>
              Run again
            </button>
          </div>
        </div>
      )}

      {!r && !loading && !error && (
        <section className="mt-6 grid gap-4 sm:grid-cols-3">
          {[
            ["1. Audit", "Why the store gets no traffic, with evidence and a fix for each problem."],
            ["2. Keyword plan", "The searches buyers type, and which ones your site doesn't answer yet."],
            ["3. Outreach", "People asking for what you sell and businesses that could stock it, with drafts you approve."],
          ].map(([t, d]) => (
            <div key={t} className={`${card} p-5`}>
              <h3 className="font-semibold text-slate-900">{t}</h3>
              <p className="mt-1 text-sm text-slate-600">{d}</p>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
