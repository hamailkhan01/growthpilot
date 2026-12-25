import Link from "next/link";
import { site } from "@/lib/site";

export const btn = "inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50";
export const btnPrimary = `${btn} bg-emerald-700 text-white hover:bg-emerald-800`;
export const btnSecondary = `${btn} border border-slate-300 bg-white text-slate-700 hover:bg-slate-50`;
export const btnGhost = `${btn} text-slate-600 hover:bg-slate-100`;
export const input = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100";
export const card = "rounded-xl border border-slate-200 bg-white";

export function Logo() {
  return (
    <span className="inline-flex items-center gap-2 font-bold text-slate-900">
      <svg viewBox="0 0 64 64" className="h-8 w-8" aria-hidden="true">
        <rect width="64" height="64" rx="14" fill="#047857" />
        <path d="M14 44 L27 31 L35 38 L50 20" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M40 20 H50 V30" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {site.name}
    </span>
  );
}

export function Nav() {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link href="/">
          <Logo />
        </Link>
        <nav className="flex items-center gap-5 text-sm text-slate-600">
          <Link href="/app" className="hover:text-slate-900">
            Open the agent
          </Link>
          <Link href="/docs" className="hover:text-slate-900">
            API docs
          </Link>
          <a href={site.repoUrl} className="hover:text-slate-900">
            GitHub
          </a>
        </nav>
      </div>
    </header>
  );
}

const TONES = {
  red: "bg-rose-100 text-rose-800",
  orange: "bg-orange-100 text-orange-800",
  amber: "bg-amber-100 text-amber-800",
  green: "bg-emerald-100 text-emerald-800",
  blue: "bg-sky-100 text-sky-800",
  violet: "bg-violet-100 text-violet-800",
  slate: "bg-slate-100 text-slate-700",
} as const;
export type Tone = keyof typeof TONES;

export function Badge({ tone = "slate", children, title }: { tone?: Tone; children: React.ReactNode; title?: string }) {
  return (
    <span title={title} className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${TONES[tone]}`}>
      {children}
    </span>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-6 text-sm text-slate-500">
        <span>
          Portfolio project by {site.author}. Sample stores, posts and businesses are fictional.
        </span>
        <a href={site.repoUrl} className="hover:text-slate-800">
          View the code on GitHub
        </a>
      </div>
    </footer>
  );
}
