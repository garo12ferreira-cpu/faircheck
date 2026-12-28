import type { Metadata } from "next";
import Link from "next/link";

import { Logo } from "@/components/Logo";
import { Report } from "@/components/Report";
import { sampleReport } from "@/lib/audit/sample";

export const metadata: Metadata = { title: "Sample report | FairCheck" };

export default function Sample() {
  return (
    <div className="min-h-screen">
      <header className="border-b" style={{ borderColor: "var(--rule)" }}>
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-6 py-4">
          <Logo />
          <Link href="/dashboard" className="btn btn-primary btn-sm">Audit your company</Link>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-6 py-10">
        <p className="mb-8 rounded px-4 py-3" style={{ background: "var(--paper-2)" }}>
          This is a real FairCheck report about an invented company. It shows the fixed checks without the AI review.
        </p>
        <Report report={sampleReport()} />
      </main>
    </div>
  );
}
