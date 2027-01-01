// Runs the fixed checks over a file of archived websites and writes the reports as JSON.
// Usage: npx tsx scripts/audit-sites.ts sites.json reports.json

import { readFileSync, writeFileSync } from "node:fs";
import { runAudit, type PageInput } from "../lib/audit";

type Archived = { country: string; host: string; capturedAt: string; warc: { crawl: string }; pages: PageInput[] };

const [input, output] = process.argv.slice(2);
const sites: Archived[] = JSON.parse(readFileSync(input, "utf8"));
const out = sites.map((s) => {
  const base = { country: s.country, host: s.host, crawl: s.warc.crawl };
  try {
    return { ...base, report: runAudit({ company: s.host.replace(/^www\./, ""), asOf: s.capturedAt, site: { requestedUrl: s.pages[0].url, pages: s.pages, capturedAt: s.capturedAt } }).report };
  } catch (e) {
    return { ...base, error: String(e) };
  }
});
writeFileSync(output, JSON.stringify(out));
console.log(`${out.length} audited, ${out.filter((o) => "error" in o).length} crashed`);
