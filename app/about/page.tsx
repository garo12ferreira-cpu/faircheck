import type { Metadata } from "next";

import { InfoPage, Rows, Start } from "@/components/Site";
import { getContent } from "@/lib/site/store";

export const metadata: Metadata = { title: "About us | FairCheck" };

export default async function About() {
  const t = (await getContent()).about;
  return (
    <InfoPage title={t.title} lead={t.lead}>
      <Rows items={t.rows} />
      <div className="mt-6"><Start label="Audit my company" /></div>
    </InfoPage>
  );
}
