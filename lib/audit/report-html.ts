// Renders a report as HTML. The app, the downloadable file and the printed PDF all
// use this one renderer, so they can never disagree. Every value is escaped here.

import { AUTHORITIES } from "./authorities";
import { LANGUAGE_NAMES } from "./language";
import { SEVERITY_ORDER, type AuditReport, type Finding, type Material, type Severity } from "./types";

export const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

const SEV: Record<Severity, string> = { critical: "Critical", high: "High", medium: "Medium", low: "Low" };
const MATERIAL: Record<Material, string> = { website: "Website", ad: "Advert", sales: "Sales material" };
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function date(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

export type Plan = { title: string; why: string; items: Finding[] }[];

export function actionPlan(findings: Finding[]): Plan {
  const urgent = (f: Finding) => f.severity === "critical" || f.severity === "high";
  const first = findings.filter((f) => f.severity === "critical" || (urgent(f) && f.effort === "Under an hour"));
  const second = findings.filter((f) => !first.includes(f) && (urgent(f) || (f.severity === "medium" && f.effort === "Under an hour")));
  const third = findings.filter((f) => !first.includes(f) && !second.includes(f));
  return [
    { title: "This week", why: "Anything critical, and serious problems that take under an hour.", items: first },
    { title: "Within 30 days", why: "The remaining serious problems and quick improvements.", items: second },
    { title: "Within 90 days", why: "Improvements that take more thought or matter less.", items: third },
  ].filter((p) => p.items.length > 0);
}

function findingHtml(f: Finding, showAsset: boolean): string {
  const more = f.occurrences - f.evidence.length;
  return `<article class="fc-finding" id="${esc(f.id)}">
<header><p class="fc-meta"><span class="fc-sev fc-${f.severity}">${SEV[f.severity]}</span><span>${esc(f.id)}</span><span>${esc(f.dimension)}</span>${f.source === "ai" ? "<span>Found by the AI review</span>" : ""}</p>
<h4>${esc(f.title)}</h4></header>
<dl>
<dt>Where</dt><dd>${showAsset ? `<p class="fc-asset">${esc(MATERIAL[f.material])}: ${esc(f.asset)}</p>` : ""}<ul class="fc-evidence">${f.evidence
    .map((e) => `<li>${e.observed ? `<span>${esc(e.quote)}</span>` : /^</.test(e.quote) ? `<code>${esc(e.quote)}</code>` : `<q>${esc(e.quote)}</q>`}<small>${esc(e.where)}</small></li>`)
    .join("")}</ul>${more > 0 ? `<p class="fc-more">and ${plural(more, "more place")}</p>` : ""}</dd>
<dt>Why it costs you clients</dt><dd><p>${esc(f.impact)}</p></dd>
<dt>How to fix it</dt><dd><p>${esc(f.fix)}</p>${f.example ? `<p class="fc-example">${/<\w/.test(f.example) || f.example.startsWith("{") ? `<code>${esc(f.example)}</code>` : esc(f.example)}</p>` : ""}<p class="fc-effort">Time needed: ${esc(f.effort.toLowerCase())}</p></dd>
${f.authorities.length ? `<dt>Rules and standards</dt><dd><ul class="fc-auth">${f.authorities.filter((a) => AUTHORITIES[a]).map((a) => `<li><a href="${esc(AUTHORITIES[a].url)}" target="_blank" rel="noreferrer">${esc(AUTHORITIES[a].name)}</a><small>${esc(AUTHORITIES[a].scope)}</small></li>`).join("")}</ul></dd>` : ""}
${f.confidence === "probable" ? `<dt>Confirm first</dt><dd><p>This depends on context that the material alone does not show. Have someone who knows the business check it before acting.</p></dd>` : ""}
</dl></article>`;
}

export type ReportPart = { key: "summary" | "findings" | "plan" | "method" | "working" | "rules"; html: string };

/** The report in reading order. The app shows the parts in tabs; print and download join them. */
export function reportParts(r: AuditReport): { cover: string; parts: ReportPart[] } {
  const counts = SEVERITY_ORDER.map((s) => [s, r.findings.filter((f) => f.severity === s).length] as const);
  const many = r.assets.length > 1;
  const cited = [...new Set(r.findings.flatMap((f) => f.authorities))].filter((a) => AUTHORITIES[a]);
  const plan = actionPlan(r.findings);
  const scored = r.dimensionScores.filter((d) => d.score !== null);

  const cover = `<header class="fc-cover">
<p class="fc-kind">Client-loss audit</p>
<h1>${esc(r.company)}</h1>
<dl><div><dt>Date</dt><dd>${date(r.createdAt)}</dd></div><div><dt>Reference</dt><dd>${esc(r.reference)}</dd></div><div><dt>Sector</dt><dd>${esc(r.sector)}</dd></div><div><dt>Review</dt><dd>${r.aiReviewed ? "Fixed checks and AI review" : "Fixed checks only"}</dd></div></dl>
</header>`;

  const summary = `<section><h2>1. Executive summary</h2>
<div class="fc-verdict"><p class="fc-score">${r.score === null ? "Not scored" : `<strong>${r.score}</strong><span>out of 100</span>`}</p><div><h3>${esc(r.verdict)}</h3><p>${esc(r.summary)}</p></div></div>
${r.findings.length ? `<ul class="fc-counts">${counts.filter(([, n]) => n).map(([s, n]) => `<li><span class="fc-sev fc-${s}">${SEV[s]}</span> ${n}</li>`).join("")}</ul>` : ""}
</section>

<section><h2>2. What was examined</h2>
<table><thead><tr><th>Material</th><th>Name</th><th>Detail</th><th>Language</th><th class="fc-num">Words</th></tr></thead><tbody>${r.assets
    .map((a) => `<tr><td>${MATERIAL[a.material]}</td><td>${esc(a.name)}</td><td>${esc(a.assessed ? a.detail : a.note)}</td><td>${esc(LANGUAGE_NAMES[a.language] ?? a.language)}</td><td class="fc-num">${a.words.toLocaleString("en-GB")}</td></tr>`)
    .join("")}</tbody></table></section>

${r.findings.length ? `<section><h2>3. Findings at a glance</h2>
<table class="fc-dims"><thead><tr><th>Area</th><th class="fc-num">Score</th><th class="fc-num">Issues</th></tr></thead><tbody>${scored.map((d) => `<tr><td>${d.dimension}</td><td class="fc-num"><span class="fc-bar" aria-hidden="true"><i style="width:${d.score}%"></i></span><span class="fc-score-n">${d.score}</span></td><td class="fc-num">${d.findings}</td></tr>`).join("")}</tbody></table>
<table><thead><tr><th>No.</th><th>Severity</th><th>Issue</th>${many ? "<th>Material</th>" : ""}<th>Time to fix</th></tr></thead><tbody>${r.findings
    .map((f) => `<tr><td><a href="#${f.id}">${f.id}</a></td><td><span class="fc-sev fc-${f.severity}">${SEV[f.severity]}</span></td><td>${esc(f.title)}</td>${many ? `<td>${esc(f.asset)}</td>` : ""}<td>${esc(f.effort)}</td></tr>`)
    .join("")}</tbody></table></section>` : `<section><h2>3 to 5. Findings and action plan</h2><p>${r.score === null ? "Nothing could be assessed, so there are no findings." : "The checks found no problems, so there is nothing to fix."}</p></section>`}`;

  const findings = r.findings.length ? `<section><h2>4. Findings in detail</h2>${r.findings.map((f) => findingHtml(f, many)).join("\n")}</section>` : "";

  const actions = r.findings.length ? `<section><h2>5. Action plan</h2>${plan.map((p) => `<div class="fc-plan"><h3>${p.title}</h3><p>${p.why}</p><ol>${p.items.map((f) => `<li>${esc(f.fix.split(/(?<=\.)\s/)[0])} <a href="#${f.id}">${f.id}</a></li>`).join("")}</ol></div>`).join("")}</section>` : "";

  const method = `<section><h2>6. Method and limits</h2>
<p>FairCheck compares each item with a fixed set of checks and records the exact text or code behind every finding.${r.aiReviewed ? " An AI reviewer then read the same material, added issues that need judgement and set aside findings that were harmless in context. An AI finding is kept only when its quotation appears word for word in the material." : ""} The score starts at 100 in each area and falls with the number and severity of findings. The weakest area counts extra. It is a way to set priorities, not a forecast of lost revenue.</p>
<ul>${[...r.limitations, "Pictures, video, page speed, colour contrast and what happens after a form is sent were not assessed.", "This report points out risks. It is not legal advice. Ask a qualified lawyer before relying on it in a legal matter."].map((l) => `<li>${esc(l)}</li>`).join("")}</ul>
${r.dismissed.length ? `<h3>Set aside as harmless in context</h3><ul>${r.dismissed.map((d) => `<li>${esc(d.title)} (${esc(d.asset)}): ${esc(d.note)}</li>`).join("")}</ul>` : ""}</section>`;

  const working = r.passed.length ? `<section><h2>7. What already works</h2>${r.assets.filter((a) => a.assessed).map((a) => {
    const ps = r.passed.filter((p) => p.asset === a.name && !/^No instance of/.test(p.label));
    const quiet = r.passed.filter((p) => p.asset === a.name).length - ps.length;
    return `${many ? `<h3>${esc(a.name)}</h3>` : ""}<ul class="fc-passed">${ps.map((p) => `<li>${esc(p.label)}</li>`).join("")}${quiet ? `<li>${plural(quiet, "wording check")} found nothing to report</li>` : ""}</ul>`;
  }).join("")}</section>` : "";

  const rules = cited.length ? `<section><h2>8. Rules and standards cited</h2><p>Each applies only within the scope shown.</p><ul class="fc-auth">${cited.map((a) => `<li><a href="${esc(AUTHORITIES[a].url)}" target="_blank" rel="noreferrer">${esc(AUTHORITIES[a].name)}</a><small>${esc(AUTHORITIES[a].scope)}. Cited in ${r.findings.filter((f) => f.authorities.includes(a)).map((f) => f.id).join(", ")}.</small></li>`).join("")}</ul></section>` : "";

  const parts: ReportPart[] = [
    { key: "summary", html: summary }, { key: "findings", html: findings }, { key: "plan", html: actions },
    { key: "method", html: method }, { key: "working", html: working }, { key: "rules", html: rules },
  ];
  return { cover, parts: parts.filter((p) => p.html) };
}

export function reportBody(r: AuditReport): string {
  const { cover, parts } = reportParts(r);
  return `<div class="fc-report">\n${[cover, ...parts.map((p) => p.html)].join("\n\n")}\n</div>`;
}

export const REPORT_CSS = `
.fc-report{--ink:#1b2433;--ink2:#4a5568;--ink3:#667080;--rule:#e3e5e1;--rule2:#c8ccc5;--paper2:#f5f6f4;--marker:#ffe45c;color:var(--ink);max-width:52rem;font-size:1rem;line-height:1.6;overflow-wrap:anywhere}
.fc-report h1{font-size:clamp(1.9rem,5vw,2.8rem);line-height:1.1;margin:.2rem 0 1.4rem;font-weight:700}
.fc-report h2{font-size:1.45rem;line-height:1.25;margin:0 0 1rem;font-weight:700}
.fc-report h3{font-size:1.12rem;margin:0 0 .3rem;font-weight:700}
.fc-report h4{font-size:1.15rem;line-height:1.35;margin:.3rem 0 .9rem;font-weight:700}
.fc-report p{margin:0 0 .7rem}.fc-report section{padding:2.2rem 0;border-top:1px solid var(--rule)}.fc-tabbed section:first-child{border-top:0;padding-top:1.8rem}
.fc-report a{color:#2a5bd7;text-underline-offset:2px;text-decoration:underline}
.fc-report ul,.fc-report ol{margin:0 0 .8rem;padding-left:1.25rem}.fc-report ul{list-style:disc}.fc-report ol{list-style:decimal}.fc-report li{margin:.3rem 0}
.fc-report small{display:block;color:var(--ink3);font-size:.85rem}
.fc-report code{font-family:"IBM Plex Mono",ui-monospace,monospace;font-size:.82rem;background:var(--paper2);padding:.1rem .3rem;border-radius:3px}
.fc-cover{padding-bottom:2rem}.fc-kind{color:var(--ink2);margin:0!important}
.fc-cover dl{display:flex;flex-wrap:wrap;gap:.8rem 2.4rem;margin:0}.fc-cover dt{color:var(--ink3);font-size:.85rem}.fc-cover dd{margin:0}
.fc-verdict{display:grid;grid-template-columns:auto 1fr;gap:1.8rem;align-items:start}
.fc-score{line-height:1.1;justify-self:start}.fc-score strong{display:block;font-size:3.4rem;background:linear-gradient(var(--marker),var(--marker)) 0 88%/100% .3em no-repeat}.fc-score span{color:var(--ink3);font-size:.85rem}
.fc-report ul.fc-counts{display:flex;flex-wrap:wrap;gap:.3rem 1.6rem;list-style:none;padding:0;margin-top:1rem}
.fc-sev{font-weight:700;font-size:.88rem;white-space:nowrap}.fc-sev::before{content:"";display:inline-block;width:.6rem;height:.6rem;border-radius:2px;margin-right:.4rem;background:currentColor}
.fc-critical{color:#8a1010}.fc-high{color:#b42318}.fc-medium{color:#935407}.fc-low{color:#3d5a80}
.fc-report table{width:100%;border-collapse:collapse;margin:0 0 1.6rem;font-size:.93rem}.fc-report th{text-align:left;color:var(--ink3);font-weight:400;font-size:.85rem}.fc-report th,.fc-report td{padding:.55rem .8rem .55rem 0;border-bottom:1px solid var(--rule);vertical-align:top}.fc-report .fc-num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.fc-bar{display:inline-block;width:7rem;height:.5rem;background:#e8edf8;margin-right:.7rem;vertical-align:middle}.fc-bar i{display:block;height:100%;background:#2a5bd7}.fc-score-n{display:inline-block;min-width:2em}
.fc-finding{padding:1.6rem 0;border-top:1px solid var(--rule);scroll-margin-top:1rem}.fc-finding:first-of-type{border-top:0;padding-top:.4rem}
.fc-report .fc-meta{display:flex;flex-wrap:wrap;gap:.2rem 1.1rem;color:var(--ink3);font-size:.88rem;margin:0}
.fc-finding dl{display:grid;grid-template-columns:9.5rem minmax(0,1fr);gap:.8rem 1.4rem;margin:0}.fc-finding dt{color:var(--ink2);font-size:.92rem;font-weight:700}.fc-finding dd{margin:0}.fc-finding dd>:last-child{margin-bottom:0}
.fc-report .fc-evidence,.fc-report .fc-auth{list-style:none;padding:0;margin:0}.fc-evidence li{margin:0 0 .6rem}.fc-evidence q{background:#fff6c2;-webkit-box-decoration-break:clone;box-decoration-break:clone}.fc-asset{font-weight:700}
.fc-more,.fc-effort{color:var(--ink3);font-size:.9rem}.fc-example{background:var(--paper2);padding:.7rem .9rem;border-radius:4px}.fc-example code{background:none;padding:0}
.fc-plan{margin-bottom:1.4rem}.fc-plan>p{color:var(--ink2)}
.fc-report .fc-passed{columns:2;column-gap:2.4rem}.fc-passed li{break-inside:avoid}
@media(max-width:640px){.fc-verdict,.fc-finding dl{grid-template-columns:minmax(0,1fr)}.fc-finding dl{gap:.25rem}.fc-finding dd{margin-bottom:.8rem}.fc-report .fc-passed{columns:1}.fc-bar{display:none}.fc-report table{display:block;overflow-x:auto;overflow-wrap:normal}}
@media print{.fc-report{max-width:none;font-size:10.5pt}.fc-report section{padding:1.2rem 0}.fc-finding header,.fc-report h2,.fc-report h3,.fc-report tr{break-after:avoid;break-inside:avoid}.fc-report a{color:inherit}.fc-report *{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
`;

export function reportDocument(r: AuditReport): string {
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>FairCheck audit: ${esc(r.company)}</title>
<style>body{margin:0;background:#fff;font-family:"Atkinson Hyperlegible",system-ui,-apple-system,"Segoe UI",sans-serif}main{padding:2.5rem 1.25rem;max-width:52rem;margin:0 auto}@page{margin:18mm 16mm}${REPORT_CSS}</style></head>
<body><main>${reportBody(r)}</main></body></html>`;
}

export function reportMarkdown(r: AuditReport): string {
  const out = [`# FairCheck audit: ${r.company}`, "", `${date(r.createdAt)}, reference ${r.reference}`, "", `**${r.verdict}**${r.score === null ? "" : `, ${r.score} out of 100`}. ${r.summary}`, ""];
  for (const f of r.findings) {
    out.push(`## ${f.id}. ${f.title}`, "", `${SEV[f.severity]}, ${f.dimension}, ${f.asset}`, "");
    for (const e of f.evidence) out.push(`- ${e.observed ? e.quote : `“${e.quote}”`} (${e.where})`);
    out.push("", `**Why it costs you clients:** ${f.impact}`, "", `**How to fix it:** ${f.fix}`, "");
    if (f.example) out.push(`> ${f.example}`, "");
    if (f.authorities.length) out.push(`Rules and standards: ${f.authorities.filter((a) => AUTHORITIES[a]).map((a) => `[${AUTHORITIES[a].name}](${AUTHORITIES[a].url})`).join("; ")}`, "");
  }
  if (r.limitations.length) out.push("## Limits", "", ...r.limitations.map((l) => `- ${l}`), "");
  out.push("FairCheck points out risks. It is not legal advice.");
  return out.join("\n");
}
