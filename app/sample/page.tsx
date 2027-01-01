import type { Metadata } from "next";

import { Report } from "@/components/Report";
import { Site } from "@/components/Site";
import { sampleReport } from "@/lib/audit/sample";

export const metadata: Metadata = { title: "Sample report | FairCheck" };

export default function Sample() {
  return (
    <Site>
      <div className="mx-auto max-w-4xl px-6 py-10">
        <p className="mb-8 rounded px-4 py-3" style={{ background: "var(--paper-2)" }}>
          This is a real FairCheck report about an invented company. It shows the fixed checks without the AI review.
        </p>
        <Report report={sampleReport()} />
      </div>
    </Site>
  );
}
