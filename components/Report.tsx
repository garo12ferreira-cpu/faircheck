"use client";

import { useMemo } from "react";

import { REPORT_CSS, reportBody, reportDocument, reportMarkdown } from "@/lib/audit/report-html";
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
  // reportBody escapes every value it prints, including text taken from websites.
  const html = useMemo(() => reportBody(report), [report]);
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

  return (
    <div>
      <style>{REPORT_CSS}</style>
      <div className="mb-8 flex flex-wrap gap-2">
        <button type="button" className="btn btn-primary btn-sm" onClick={print}>Print or save as PDF</button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => save(`${slug}.html`, "text/html", reportDocument(report))}>Download report</button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => save(`${slug}.md`, "text/markdown", reportMarkdown(report))}>Download as Markdown</button>
      </div>
      <div dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
}
