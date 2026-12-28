import Link from "next/link";
import { Show, SignInButton, SignUpButton, UserButton } from "@clerk/nextjs";

import { Logo } from "@/components/Logo";

const NOTES = [
  { text: "We are the UK’s leading heating company.", sev: "Medium", cls: "sev-medium", title: "A claim with nothing behind it", fix: "Say how many boilers you have fitted, and since when." },
  { text: "So easy your grandmother could use it.", sev: "High", cls: "sev-high", title: "Leans on an age stereotype", fix: "“Set up in three steps, no manual needed.”" },
  { text: "Are you broke after Christmas?", sev: "High", cls: "sev-high", title: "Tells the reader about their finances", fix: "Meta rejects adverts like this. Lead with the price instead." },
];

const MATERIALS = [
  { name: "Your website", body: "Give the address. FairCheck reads the home page and the main pages for missing contact details, dead links, forms that turn people away, pages a phone or a screen reader cannot use, and claims nobody believes." },
  { name: "Your adverts", body: "Paste the words and the audience settings. It checks for promises you cannot prove, wording that shuts people out, platform rules, and whether the reader knows what to do next." },
  { name: "Your sales material", body: "Upload decks, brochures, proposals, emails and call scripts. It looks for assumptions about who the buyer is, missing proof, leftover blanks and endings that ask for nothing." },
];

const PARTS = [
  ["Where", "The exact sentence, field or line of code, and the page it is on."],
  ["Why it costs you clients", "Who leaves at that point, and what they think when they do."],
  ["How to fix it", "The change to make, replacement wording and how long it takes."],
  ["Rules and standards", "The law, accessibility standard or platform policy involved, and where it applies."],
];

function Start({ label }: { label: string }) {
  return (
    <>
      <Show when="signed-out"><SignUpButton mode="modal"><button type="button" className="btn btn-primary">{label}</button></SignUpButton></Show>
      <Show when="signed-in"><Link href="/dashboard" className="btn btn-primary">{label}</Link></Show>
    </>
  );
}

export default function Landing() {
  return (
    <div className="min-h-screen">
      <header className="border-b" style={{ borderColor: "var(--rule)" }}>
        <nav className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-4">
          <Logo />
          <div className="flex items-center gap-2">
            <Link href="/sample" className="btn btn-quiet hidden sm:inline-flex">Sample report</Link>
            <Show when="signed-out"><SignInButton mode="modal"><button type="button" className="btn btn-secondary btn-sm">Sign in</button></SignInButton></Show>
            <Show when="signed-in"><Link href="/dashboard" className="btn btn-primary btn-sm">Dashboard</Link><UserButton /></Show>
          </div>
        </nav>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl gap-12 px-6 pb-20 pt-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-center lg:pt-24">
          <div className="max-w-xl">
            <h1 className="t-display">Find out what is costing you clients.</h1>
            <p className="t-lead mt-6">FairCheck audits your website, adverts and sales material for bias and other flaws that make buyers leave. You get a detailed report on where each one is and how to fix it.</p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Start label="Audit my company" />
              <Link href="/sample" className="btn btn-secondary">Read a sample report</Link>
            </div>
          </div>
          <figure className="panel p-6" aria-label="Three sentences from an example company, with FairCheck’s notes">
            {NOTES.map((n, i) => (
              <div key={n.text} className={i ? "mt-6 border-t pt-6" : ""} style={{ borderColor: "var(--rule)" }}>
                <p className="text-[1.15rem]"><span className="marker">{n.text}</span></p>
                <p className="mt-2 t-small"><span className={`font-bold ${n.cls}`}>{n.sev}.</span> <span className="font-bold">{n.title}.</span> <span className="soft">{n.fix}</span></p>
              </div>
            ))}
          </figure>
        </section>

        <section className="border-t" style={{ borderColor: "var(--rule)" }}>
          <div className="mx-auto max-w-6xl px-6 py-20">
            <h2 className="t-h2 max-w-2xl">What it reads</h2>
            <dl className="mt-8">
              {MATERIALS.map((m) => (
                <div key={m.name} className="grid gap-2 border-t py-7 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] md:gap-12" style={{ borderColor: "var(--rule)" }}>
                  <dt className="t-h3">{m.name}</dt><dd className="max-w-[62ch] soft">{m.body}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section style={{ background: "var(--paper-2)" }}>
          <div className="mx-auto grid max-w-6xl gap-12 px-6 py-20 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            <div>
              <h2 className="t-h2">A report you can act on</h2>
              <p className="mt-4 soft">Written like a legal memo: summary, evidence, reasoning, remedy. Every finding quotes your own material, and the action plan puts the urgent fixes first.</p>
              <Link href="/sample" className="text-link mt-4 inline-block">Read a sample report</Link>
            </div>
            <dl>
              {PARTS.map(([t, b]) => (
                <div key={t} className="border-t py-4" style={{ borderColor: "var(--rule-strong)" }}><dt className="font-bold">{t}</dt><dd className="soft">{b}</dd></div>
              ))}
            </dl>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-6 py-20">
          <h2 className="t-h2">Two reviewers, and neither is taken on trust</h2>
          <p className="mt-4 max-w-[62ch] soft">Fixed checks run first and give the same answer every time. Then an AI reviewer reads for tone and context. Its findings count only if the words it quotes really are in your material.</p>
          <div className="mt-8"><Start label="Start an audit" /></div>
        </section>
      </main>

      <footer className="border-t" style={{ borderColor: "var(--rule)" }}>
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-6 py-8 t-small muted sm:flex-row sm:justify-between">
          <p>FairCheck, built by Gabriel Ferreira.</p><p>FairCheck points out risks. It isn&apos;t legal advice.</p>
        </div>
      </footer>
    </div>
  );
}
