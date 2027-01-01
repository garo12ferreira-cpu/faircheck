import type { Metadata } from "next";

import { InfoPage, Rows, Start } from "@/components/Site";

export const metadata: Metadata = { title: "Our objective | FairCheck" };

export default function Objective() {
  return (
    <InfoPage title="Our objective" lead="We want no company to lose a client over a problem it could have fixed, and no client to be turned away by careless or biased wording.">
      <Rows items={[
        ["Find what drives clients away", "Most people who leave a website never explain why. We look for the reasons they would give: a promise with no proof, a form they cannot complete, a sentence that was clearly not written for them."],
        ["Make selling fairer", "Bias in an advert or a form is often an accident. It still tells people they are not welcome. We point to the exact words and suggest wording that includes them."],
        ["Give small companies expert-level detail", "A report should read like the work of a careful professional: evidence, reasoning, the rules that apply and a clear remedy, in language anyone can follow."],
        ["Lead to action", "A list of faults helps nobody. Each report includes a plan that puts the urgent fixes first and says roughly how long each one takes."],
      ]} />
      <div className="mt-6"><Start label="Audit my company" /></div>
    </InfoPage>
  );
}
