import type { Metadata } from "next";
import Link from "next/link";

import { InfoPage, Rows, Start } from "@/components/Site";
import { getContent } from "@/lib/site/store";

export const metadata: Metadata = { title: "How it works | FairCheck" };

export default async function HowItWorks() {
  const t = (await getContent()).how;
  return (
    <InfoPage title={t.title} lead={t.lead}>
      <Rows numbered items={t.rows} />
      <section className="border-t pt-7" style={{ borderColor: "var(--rule)" }}>
        <h2 className="t-h3">{t.dataTitle}</h2>
        <p className="mt-2 max-w-[62ch] soft whitespace-pre-line">{t.dataBody}</p>
      </section>
      <div className="mt-10 flex flex-wrap gap-3"><Start label="Start an audit" /><Link href="/sample" className="btn btn-secondary">Read a sample report</Link></div>
    </InfoPage>
  );
}
