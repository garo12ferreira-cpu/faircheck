import type { Metadata } from "next";

import { InfoPage, Rows, Start } from "@/components/Site";
import { getContent } from "@/lib/site/store";

export const metadata: Metadata = { title: "Our objective | FairCheck" };

export default async function Objective() {
  const t = (await getContent()).objective;
  return (
    <InfoPage title={t.title} lead={t.lead}>
      <Rows items={t.rows} />
      <div className="mt-6"><Start label="Audit my company" /></div>
    </InfoPage>
  );
}
