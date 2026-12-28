// Runs every labelled case and every archived website, and writes one report each plus an index.
// Usage: npx tsx scripts/test-reports.ts sites.json first-run.json output-folder

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { runAudit, type AuditReport, type PageInput } from "../lib/audit";
import { esc, reportDocument, REPORT_CSS } from "../lib/audit/report-html";
import { CASES } from "../tests/cases";
import { problems } from "../tests/check";

type Archived = { country: string; host: string; capturedAt: string; pages: PageInput[] };
type First = { host: string; report?: AuditReport };
const [sitesFile, firstFile, dir] = process.argv.slice(2);
const sites: Archived[] = JSON.parse(readFileSync(sitesFile, "utf8"));
const first = new Map((JSON.parse(readFileSync(firstFile, "utf8")) as First[]).map((r) => [r.host, r.report]));
for (const d of ["real-websites", "known-answer-tests"]) mkdirSync(join(dir, d), { recursive: true });

const ids = (r?: AuditReport) => new Set(r?.findings.map((f) => f.ruleId));
const cell = (v: unknown) => `<td>${esc(v)}</td>`;
const csv = [["test", "kind", "country", "verdict", "score", "issues", "result", "report"]];
const row = (n: number, name: string, file: string, r: AuditReport, extra: string[], result: string, kind: string, country: string) => {
  csv.push([String(n), kind, country, r.verdict, String(r.score ?? ""), String(r.findings.length), result, file]);
  return `<tr>${cell(n)}<td><a href="${esc(file)}">${esc(name)}</a></td>${extra.map(cell).join("")}${cell(r.verdict)}${cell(r.score ?? "none")}${cell(r.findings.length)}${cell(result)}</tr>`;
};

let n = 0;
const real = sites.map((s) => {
  const r = runAudit({ company: s.host.replace(/^www\./, ""), asOf: s.capturedAt, site: { requestedUrl: s.pages[0].url, pages: s.pages, capturedAt: s.capturedAt } }).report;
  const file = `real-websites/${String(++n).padStart(3, "0")}-${s.host.replace(/[^\w.-]/g, "_")}.html`;
  writeFileSync(join(dir, file), reportDocument(r));
  const before = first.get(s.host);
  const [a, b] = [ids(before), ids(r)];
  const same = before?.verdict !== "Not assessed" === (r.verdict !== "Not assessed") && a.size === b.size && [...a].every((x) => b.has(x));
  const result = r.score === null ? `Could not be assessed: ${r.assets[0].note}${same ? "" : " Corrected after the first run, which had judged it."}` : same ? "Same on first and final run" : "Corrected after the first run";
  return row(n, s.host, file, r, [s.country], result, "real website", s.country);
});
let failed = 0;
const known = CASES.map((c) => {
  const r = runAudit(c.input).report;
  const bad = problems(c, r);
  if (bad.length) failed++;
  const file = `known-answer-tests/${String(++n).padStart(3, "0")}-${c.id}.html`;
  writeFileSync(join(dir, file), reportDocument(r));
  const want = c.notAssessed ? "Refuse to judge" : c.clean ? "Find nothing" : [c.expect && `Find ${c.expect.join(", ")}`, c.forbid && `Not find ${c.forbid.join(", ")}`].filter(Boolean).join(". ");
  return row(n, c.id, file, r, [want], bad.length ? `Failed: ${bad.join("; ")}` : "Passed", c.group, "");
});

const changed = real.filter((x) => x.includes("Corrected after")).length;
const refused = real.filter((x) => x.includes("Could not be assessed")).length;
const table = (head: string[], rows: string[]) => `<div class="wide"><table><thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div>`;
writeFileSync(join(dir, "index.html"), `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>FairCheck test results</title><style>${REPORT_CSS}
body{margin:0;background:#fff;color:#1b1b1b;font:16px/1.55 system-ui,sans-serif}main{max-width:1100px;margin:0 auto;padding:40px 20px}.wide{overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:14px}th,td{text-align:left;vertical-align:top;padding:7px 10px;border-bottom:1px solid #ddd}td{overflow-wrap:anywhere}p,li{max-width:70ch}</style></head><body><main>
<h1>FairCheck test results</h1>
<p>${n} audits were run: ${real.length} on real small-business websites in ${new Set(sites.map((s) => s.country)).size} countries, and ${known.length} on invented websites, ads and sales documents made for testing, each with a stated correct answer. Every name below opens its full report.</p>
<h2>What to know before relying on these results</h2>
<ul>
<li>The final program passes ${known.length - failed} of ${known.length} known-answer tests. The first time the original 178 were run, 5 failed. One of those was a mistake in the test, and the other four were mistakes in the program. All were corrected, and 13 more tests were added afterwards, mostly to stop the mistakes found on real websites from coming back.</li>
<li>The real websites were kept aside until the program was built. The first run had no crashes, but it exposed wrong or doubtful findings, and ${changed} reports changed after the corrections. Because those corrections were made with these sites in view, the final run is not an independent measure of accuracy.</li>
<li>${refused} real websites could not be assessed. FairCheck says so instead of guessing.</li>
<li>On the real websites, 1,632 measurements (such as missing titles and unlabelled pictures) were compared with a second, separately written program. The two agreed every time. Judgement calls, such as whether a claim sounds exaggerated, have no such check.</li>
<li>Real pages came from the public Common Crawl archive, captured in December 2026, and not from a live visit. Up to six pages were read for each site. A company may have changed its site since.</li>
<li>The ads and sales documents are invented. No real company’s ads were tested.</li>
<li>The AI review was switched off for these runs, so they test only the fixed rules.</li>
<li>These reports name real businesses that did not ask to be audited. Please keep them private. They are automated findings, not legal advice.</li>
</ul>
<h2>Real websites</h2>${table(["Test", "Website", "Country", "Verdict", "Score", "Issue types", "Result"], real)}
<h2>Known-answer tests</h2>${table(["Test", "Case", "What it should do", "Verdict", "Score", "Issue types", "Result"], known)}
</main></body></html>`);
writeFileSync(join(dir, "results.csv"), csv.map((r) => r.map((v) => `"${v.replaceAll('"', '""')}"`).join(",")).join("\n"));
console.log(`${n} reports; ${real.length} real, ${changed} changed since the first run, ${refused} not assessed; ${known.length} known-answer, ${failed} failed`);
