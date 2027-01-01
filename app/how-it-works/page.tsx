import type { Metadata } from "next";
import Link from "next/link";

import { InfoPage, Rows, Start } from "@/components/Site";

export const metadata: Metadata = { title: "How it works | FairCheck" };

export default function HowItWorks() {
  return (
    <InfoPage title="How it works" lead="You give FairCheck the material you use to win clients. It gives you a report on what is costing you clients, where each problem is and how to fix it.">
      <Rows numbered items={[
        ["Create an account", "Sign up and open a new audit. Enter your company name and sector, because jobs, housing and finance have stricter rules on wording."],
        ["Add your material", "Give your website address, paste your adverts, and upload decks, brochures, proposals, emails or call scripts. One item is enough to start."],
        ["Fixed checks run", "FairCheck reads the home page and up to five main pages of your website, then tests everything against the same set of checks for bias, trust, clarity, accessibility, legal risk and the path to buying."],
        ["An AI reviewer reads it too", "It looks for problems of tone and context that fixed checks miss. Its findings count only if the words it quotes really are in your material."],
        ["You get the report", "It has a summary, every finding with its evidence and fix, an action plan and the rules cited. You can print it, save it as a PDF or download it."],
        ["Fix, then check again", "Work through the action plan and run a new audit to see what is left. Your past reports stay in your history until you delete them."],
      ]} />
      <section className="border-t pt-7" style={{ borderColor: "var(--rule)" }}>
        <h2 className="t-h3">What happens to your material</h2>
        <p className="mt-2 max-w-[62ch] soft">Uploaded files are opened on your own computer, and only their text is sent to us. The text is also sent to OpenAI for the AI review. Your report, which quotes parts of the material, is saved to your account.</p>
      </section>
      <div className="mt-10 flex flex-wrap gap-3"><Start label="Start an audit" /><Link href="/sample" className="btn btn-secondary">Read a sample report</Link></div>
    </InfoPage>
  );
}
