import type { Metadata } from "next";

import { InfoPage, Rows, Start } from "@/components/Site";

export const metadata: Metadata = { title: "About us | FairCheck" };

export default function About() {
  return (
    <InfoPage title="About us" lead="FairCheck was built by Gabriel Ferreira. It helps companies see their website, adverts and sales material the way a careful client sees them, including the client who left without saying why.">
      <Rows items={[
        ["What we do", "We audit the material a company uses to win clients. We look for bias, claims nobody believes, missing information and anything else that makes a buyer leave. Then we write a report on where each problem is and how to fix it."],
        ["Who it is for", "Any company that sells through a website, adverts or sales documents. It suits small companies in particular, because few of them have a lawyer, an accessibility specialist and a copywriter to check every page."],
        ["What we stand by", "Every finding shows its evidence, so you can check it yourself. When something depends on context, the report says so. When we cannot read a page, we tell you and do not guess."],
        ["What we are not", "We are not a law firm, and a report is not legal advice. It shows you the risks and the rules behind them, so you know what to fix and what to ask a lawyer."],
      ]} />
      <div className="mt-6"><Start label="Audit my company" /></div>
    </InfoPage>
  );
}
