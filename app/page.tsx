import Link from "next/link";

import { Site, Start } from "@/components/Site";
import { Tabs } from "@/components/Tabs";
import { getContent } from "@/lib/site/store";

const NOTES = [
  { text: "We are the UK’s leading heating company.", sev: "Medium", cls: "sev-medium", title: "A claim with nothing behind it", fix: "Say how many boilers you have fitted, and since when." },
  { text: "So easy your grandmother could use it.", sev: "High", cls: "sev-high", title: "Leans on an age stereotype", fix: "“Set up in three steps, no manual needed.”" },
  { text: "Are you broke after Christmas?", sev: "High", cls: "sev-high", title: "Tells the reader about their finances", fix: "Meta rejects adverts like this. Lead with the price instead." },
];

export default async function Landing() {
  const t = (await getContent()).home;
  return (
    <Site>
        <section className="mx-auto grid max-w-6xl gap-12 px-6 pb-20 pt-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-center lg:pt-24">
          <div className="max-w-xl">
            <h1 className="t-display">{t.title}</h1>
            <p className="t-lead mt-6 whitespace-pre-line">{t.lead}</p>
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
            <h2 className="t-h2 max-w-2xl">{t.readsTitle}</h2>
            <div className="mt-6">
              <Tabs label="What FairCheck reads" tabs={t.reads.map((m, i) => ({ key: String(i), label: m.title, content: <p className="max-w-[62ch] t-lead whitespace-pre-line">{m.body}</p> }))} />
            </div>
          </div>
        </section>

        <section style={{ background: "var(--paper-2)" }}>
          <div className="mx-auto grid max-w-6xl gap-12 px-6 py-20 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            <div>
              <h2 className="t-h2">{t.reportTitle}</h2>
              <p className="mt-4 soft whitespace-pre-line">{t.reportBody}</p>
              <Link href="/sample" className="text-link mt-4 inline-block">Read a sample report</Link>
            </div>
            <dl>
              {t.parts.map((p, i) => (
                <div key={i} className="border-t py-4" style={{ borderColor: "var(--rule-strong)" }}><dt className="font-bold">{p.title}</dt><dd className="soft whitespace-pre-line">{p.body}</dd></div>
              ))}
            </dl>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-6 py-20">
          <h2 className="t-h2">{t.trustTitle}</h2>
          <p className="mt-4 max-w-[62ch] soft whitespace-pre-line">{t.trustBody}</p>
          <div className="mt-8"><Start label="Start an audit" /></div>
        </section>
    </Site>
  );
}
