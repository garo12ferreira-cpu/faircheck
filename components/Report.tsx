"use client";

import { useMemo, useRef, useState, type MouseEvent } from "react";

import { Tabs } from "@/components/Tabs";
import { REPORT_CSS, reportParts, type ReportPart, reportDocument, reportMarkdown } from "@/lib/audit/report-html";
import type { AuditReport } from "@/lib/audit/types";

function save(name: string, type: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function Report({ report }: { report: AuditReport }) {
  // reportParts escapes every value it prints, including text taken from websites.
  const { cover, parts } = useMemo(() => reportParts(report), [report]);
  const [tab, setTab] = useState<string>("summary");
  const root = useRef<HTMLDivElement>(null);
  const slug = `faircheck-${report.company.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "audit"}`;

  const print = () => {
    const frame = document.createElement("iframe");
    frame.style.cssText = "position:fixed;width:0;height:0;border:0";
    frame.title = "Print";
    frame.srcdoc = reportDocument(report);
    frame.onload = () => {
      frame.contentWindow!.onafterprint = () => frame.remove();
      frame.contentWindow!.print();
    };
    document.body.append(frame);
  };

  const names: Record<ReportPart["key"], string> = { summary: "Summary", findings: `Findings (${report.findings.length})`, plan: "Action plan", working: "What works", method: "Method", rules: "Rules cited" };

  // “F3” in the summary or action plan opens that finding in its own tab.
  const openFinding = (e: MouseEvent) => {
    const href = (e.target as Element).closest("a")?.getAttribute("href");
    if (!href?.startsWith("#")) return;
    e.preventDefault();
    setTab("findings");
    requestAnimationFrame(() => {
      const el = root.current?.querySelector<HTMLElement>(`[id="${CSS.escape(href.slice(1))}"]`);
      if (!el) return;
      el.tabIndex = -1;
      el.focus({ preventScroll: true });
      el.scrollIntoView({ block: "start" });
    });
  };

  return (
    <div ref={root} onClick={openFinding}>
      <style>{REPORT_CSS}</style>
      <div className="mb-8 flex flex-wrap gap-2">
        <button type="button" className="btn btn-primary btn-sm" onClick={print}>Print or save as PDF</button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => save(`${slug}.html`, "text/html", reportDocument(report))}>Download report</button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => save(`${slug}.md`, "text/markdown", reportMarkdown(report))}>Download as Markdown</button>
      </div>
      <div className="fc-report" dangerouslySetInnerHTML={{ __html: cover }} />
      <Tabs label="Parts of the report" value={tab} onChange={setTab} panelClass="fc-report fc-tabbed" tabs={parts.map((p) => ({ key: p.key, label: names[p.key], content: <div dangerouslySetInnerHTML={{ __html: p.html }} /> }))} />
    </div>
  );
}
