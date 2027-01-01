import type { AuditReport } from "../lib/audit/types";
import type { Case } from "./cases";

/** Every way this report differs from what the case says it should contain. */
export function problems(c: Case, r: AuditReport): string[] {
  const got = [...new Set(r.findings.map((f) => f.ruleId))];
  const bad: string[] = [];
  if (c.notAssessed) return r.score === null && !got.length ? [] : [`should not have been assessed, but found ${got.join(", ")}`];
  if (r.score === null) bad.push("was not assessed");
  for (const e of c.expect ?? []) if (!got.includes(e)) bad.push(`missed ${e}`);
  // With `expect`, anything else that turns up is a false alarm too, unless the case is about a structural mix.
  for (const f of c.forbid ?? []) if (got.includes(f)) bad.push(`false alarm ${f}`);
  if (c.clean) for (const g of got) bad.push(`false alarm ${g}`);
  return bad;
}
