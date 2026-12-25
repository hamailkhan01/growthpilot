import Link from "next/link";
import { Badge, btnPrimary, btnSecondary, card, Footer, Nav } from "@/components/ui";

const AGENTS = [
  { icon: "🔎", name: "Reader", text: "Reads your home page, products, collections, blog, robots.txt and sitemap. On Shopify it also reads the public product feed." },
  { icon: "🩺", name: "Auditor", text: "Finds why you get no traffic: pages hidden from Google, thin product pages, missing reviews, slow pages. Every problem shows the evidence and the fix." },
  { icon: "🧭", name: "Keyword planner", text: "Turns your catalog into the searches buyers actually type, checks which ones your site already answers, and writes the brief for each missing page." },
  { icon: "🙋", name: "Buyer finder", text: "Finds public posts from people asking for what you sell, scores how ready they are to buy, and explains the score." },
  { icon: "💬", name: "Reply writer", text: "Drafts a reply that helps first, using advice from your own pages, and mentions your store once, with a disclosure." },
  { icon: "🤝", name: "Partner finder", text: "Finds cafés, boutiques, offices or designers that could stock, resell or bulk-buy your products, and drafts a short email." },
  { icon: "🛡️", name: "Reviewer", text: "Checks every draft against community rules, disclosure, real prices and anti-spam law, and sends AI drafts back until they pass." },
];

const SAFETY = [
  ["Nothing is posted or sent automatically", "Every reply and email waits in your approval queue. You post it yourself."],
  ["Always disclosed", "Replies say you run the store whenever it's mentioned, and never pose as a customer."],
  ["Respects community rules", "If a community bans self-promotion, the reply helps without mentioning the store."],
  ["Anti-spam law built in", "Partner emails need your name, postal address and an opt-out line before they can be approved."],
  ["No personal data collected", "It finds public posts and business websites. It doesn't collect usernames or personal emails."],
  ["Safe to point at any URL", "The store reader blocks private and internal addresses, re-checks every redirect and caps download size."],
];

export default function Home() {
  return (
    <>
      <Nav />
      <main>
        <section className="mx-auto max-w-6xl px-4 pb-12 pt-14">
          <div className="max-w-3xl">
            <Badge tone="green">AI growth agent for websites and Shopify stores</Badge>
            <h1 className="mt-4 text-4xl font-bold leading-tight tracking-tight text-slate-900 sm:text-5xl">
              Your store isn&apos;t the problem. <span className="text-emerald-700">Nobody can find it.</span>
            </h1>
            <p className="mt-5 text-lg leading-relaxed text-slate-600">
              GrowthPilot reads your store and explains why it gets no traffic. It finds people online who are asking for what you sell, and businesses that could stock it. Then it drafts the replies and emails. You approve every word before anything goes out.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/app?sample=kettle-crane" className={btnPrimary}>
                Try it with a sample store
              </Link>
              <Link href="/app" className={btnSecondary}>
                Audit my own store
              </Link>
            </div>
            <p className="mt-3 text-sm text-slate-500">The store audit works on any real website or Shopify store, free. Buyer posts and partner leads use sample data unless live API keys are added.</p>
          </div>
        </section>

        <section className="border-y border-slate-200 bg-white">
          <div className="mx-auto max-w-6xl px-4 py-12">
            <h2 className="text-2xl font-bold text-slate-900">Seven agents, one run</h2>
            <p className="mt-2 text-slate-600">Each agent hands its results to the next. The whole run takes a few seconds.</p>
            <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {AGENTS.map((a, i) => (
                <li key={a.name} className={`${card} p-5`}>
                  <div className="flex items-center gap-2">
                    <span className="text-2xl" aria-hidden="true">
                      {a.icon}
                    </span>
                    <span className="text-xs font-semibold text-slate-400">STEP {i + 1}</span>
                  </div>
                  <h3 className="mt-2 font-semibold text-slate-900">{a.name}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-slate-600">{a.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-12">
          <h2 className="text-2xl font-bold text-slate-900">Built so it can&apos;t get your accounts banned</h2>
          <p className="mt-2 max-w-2xl text-slate-600">Automated self-promotion gets stores banned from communities and email providers. GrowthPilot is designed around that.</p>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {SAFETY.map(([t, d]) => (
              <div key={t} className={`${card} p-5`}>
                <h3 className="font-semibold text-slate-900">✓ {t}</h3>
                <p className="mt-1 text-sm text-slate-600">{d}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-16">
          <div className="rounded-2xl bg-emerald-800 p-8 text-white sm:p-10">
            <h2 className="text-2xl font-bold">See what it finds</h2>
            <p className="mt-2 max-w-2xl text-emerald-100">Three fictional stores have realistic problems planted: a coffee roaster, a dog-sweater shop and a standing-desk company. Or paste your own store&apos;s address.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/app?sample=kettle-crane" className="rounded-lg bg-white px-4 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-50">
                Kettle &amp; Crane (coffee)
              </Link>
              <Link href="/app?sample=pawsome-threads" className="rounded-lg bg-white/10 px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/30 hover:bg-white/20">
                Pawsome Threads (dog clothing)
              </Link>
              <Link href="/app?sample=lumen-desk" className="rounded-lg bg-white/10 px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/30 hover:bg-white/20">
                Lumen Desk Co. (office furniture)
              </Link>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
