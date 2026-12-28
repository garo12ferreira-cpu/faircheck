// Runs every check and assembles the report. Deterministic: the same input
// always gives the same findings and score.

import { auditAd, auditSales } from "./materials";
import { auditWebsite, type MaterialResult } from "./website";
import { DIMENSIONS, SEVERITY_ORDER, type AuditInput, type AuditReport, type Finding, type Severity } from "./types";

export * from "./types";

const DEDUCTION: Record<Severity, number> = { critical: 40, high: 22, medium: 10, low: 4 };

export type RuleRun = { report: AuditReport; materials: MaterialResult[] };

export function runAudit(input: AuditInput): RuleRun {
  const asOf = new Date(input.asOf ?? Date.now());
  const sector = input.sector ?? "General";
  const materials: MaterialResult[] = [];
  if (input.site) materials.push(auditWebsite(input.site, sector, new Date(input.site.capturedAt ?? asOf)));
  for (const ad of input.ads ?? []) materials.push(auditAd(ad, input.company, sector));
  for (const doc of input.sales ?? []) materials.push(auditSales(doc, sector, asOf));

  const findings: Finding[] = materials.flatMap((m) => m.findings.map((f) => ({ ...f, id: "", source: "rule" as const, asset: m.asset.name, material: m.asset.material })));
  const report: AuditReport = {
    version: 3,
    reference: `FC-${asOf.toISOString().slice(0, 10).replace(/-/g, "")}-${hash(input.company + materials.map((m) => m.asset.name).join())}`,
    company: input.company,
    sector,
    createdAt: asOf.toISOString(),
    verdict: "Not assessed",
    score: null,
    dimensionScores: [],
    summary: "",
    aiReviewed: false,
    assets: materials.map((m) => m.asset),
    findings,
    dismissed: [],
    passed: materials.flatMap((m) => m.passed),
    limitations: materials.flatMap((m) => m.limitations),
  };
  finalize(report);
  return { report, materials };
}

/** Sort, number and score. Called again after the AI review changes the findings. */
export function finalize(r: AuditReport): void {
  const rank = (f: Finding) => SEVERITY_ORDER.indexOf(f.severity) * 10 + (f.confidence === "probable" ? 5 : 0);
  r.findings.sort((a, b) => rank(a) - rank(b) || DIMENSIONS.indexOf(a.dimension) - DIMENSIONS.indexOf(b.dimension) || b.occurrences - a.occurrences);
  r.findings.forEach((f, i) => (f.id = `F${i + 1}`));

  const assessed = r.assets.filter((a) => a.assessed).length;
  if (!assessed) {
    r.score = null;
    r.verdict = "Not assessed";
    r.dimensionScores = DIMENSIONS.map((dimension) => ({ dimension, score: null, findings: 0 }));
    r.summary = r.assets.map((a) => a.note).filter(Boolean).join(" ") || "Nothing was provided to assess.";
    return;
  }
  const passedDims = new Set(r.passed.map((p) => dimensionOf(p.ruleId)));
  r.dimensionScores = DIMENSIONS.map((dimension) => {
    const fs = r.findings.filter((f) => f.dimension === dimension);
    if (!fs.length && !passedDims.has(dimension)) return { dimension, score: null, findings: 0 };
    // Averaged over the materials, so auditing more of them does not lower the score by itself.
    const lost = fs.reduce((n, f) => n + DEDUCTION[f.severity] * (f.confidence === "probable" ? 0.6 : 1), 0) / Math.sqrt(assessed);
    return { dimension, score: Math.max(0, Math.round(100 - lost)), findings: fs.length };
  });
  const scored = r.dimensionScores.filter((d) => d.score !== null).map((d) => d.score!);
  const mean = scored.reduce((a, b) => a + b, 0) / scored.length;
  // The weakest area pulls the total down: a buyer lost there does not see the rest.
  r.score = Math.round(mean * 0.7 + Math.min(...scored) * 0.3);

  const n = (s: Severity) => r.findings.filter((f) => f.severity === s).length;
  r.verdict = n("critical") || n("high") >= 4 ? "Serious problems" : n("high") || n("medium") >= 4 ? "Needs work" : r.findings.length ? "Minor issues" : "In good shape";
  if (!r.aiReviewed) r.summary = ruleSummary(r);
}

function dimensionOf(ruleId: string): string {
  if (ruleId.startsWith("bias-") || ruleId === "ad-targeting") return "Bias and inclusion";
  if (ruleId.startsWith("a11y-")) return "Accessibility";
  if (/^(legal|claim-(guarantee|health|income|green|free)|ad-personal|email-(fake|opt))/.test(ruleId)) return "Legal and compliance";
  if (/^(clarity-|site-h1|email-|deck-|ad-no-specifics)/.test(ruleId)) return "Clarity of message";
  if (/^(site-(viewport|contact|action|broken)|ad-no-action|sales-no-(next|contact))/.test(ruleId)) return "Path to purchase";
  if (/^(claim-|tone-|copy-|site-(https|placeholder|stale|dead)|sales-|ad-no-brand)/.test(ruleId)) return "Trust and credibility";
  return "Visibility and technical";
}

function ruleSummary(r: AuditReport): string {
  const total = r.findings.length;
  const looked = r.assets.filter((a) => a.assessed).length;
  const scope = `${looked} ${looked === 1 ? "item" : "items"}`;
  if (!total) return `FairCheck reviewed ${scope} for ${r.company} and found no problems with the checks it ran. That is a good sign, but not proof that none exist. Section 6 lists what was outside this review.`;
  const urgent = r.findings.filter((f) => f.severity === "critical" || f.severity === "high");
  const top = (urgent.length ? urgent : r.findings).slice(0, 3).map((f) => lowerFirst(f.title));
  const worst = r.dimensionScores.filter((d) => d.score !== null).sort((a, b) => a.score! - b.score!)[0];
  return `FairCheck reviewed ${scope} for ${r.company} and found ${total} ${total === 1 ? "issue" : "issues"}${urgent.length ? `, ${urgent.length} of which ${urgent.length === 1 ? "needs" : "need"} prompt attention` : ", none of them urgent"}. The weakest area is ${worst.dimension.toLowerCase()}. ${top.length === 1 ? "The issue to fix first" : "The issues to fix first"}: ${top.join("; ")}.`;
}

const lowerFirst = (s: string) => (/^(?:[A-Z]{2,}|I\b|Google|Meta)/.test(s) ? s : s[0].toLowerCase() + s.slice(1));

function hash(s: string): string {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.codePointAt(0)!, 16777619);
  return (h >>> 0).toString(36).toUpperCase().padStart(6, "0").slice(-6);
}
