// Validates what the browser sends before anything runs.

import { AD_PLATFORMS, SALES_KINDS, SECTORS, type AdInput, type SalesInput, type Sector } from "./types";

export const LIMITS = { company: 120, items: 10, adText: 8_000, salesText: 80_000, total: 300_000 };

export type AuditRequest = { company: string; sector: Sector; url: string; ads: AdInput[]; sales: SalesInput[] };

const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const oneOf = <T extends string>(list: readonly T[], v: unknown, fallback: T): T => (list.includes(v as T) ? (v as T) : fallback);

export function parseRequest(body: unknown): { ok: true; value: AuditRequest } | { ok: false; error: string } {
  if (!body || typeof body !== "object" || Array.isArray(body)) return { ok: false, error: "The request was not understood." };
  const b = body as Record<string, unknown>;
  const company = text(b.company).slice(0, LIMITS.company);
  const url = text(b.url).slice(0, 2000);
  if (!company) return { ok: false, error: "Enter the company name." };

  const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => Boolean(x) && typeof x === "object" && text((x as Record<string, unknown>).text) !== "") : []);
  const rawAds = list(b.ads);
  const rawSales = list(b.sales);
  if (rawAds.length > LIMITS.items || rawSales.length > LIMITS.items) return { ok: false, error: `Send at most ${LIMITS.items} adverts and ${LIMITS.items} sales documents at a time.` };

  const used = new Set<string>();
  const unique = (name: string) => {
    let n = name;
    for (let i = 2; used.has(n); i++) n = `${name} (${i})`;
    used.add(n);
    return n;
  };
  const ads: AdInput[] = rawAds.map((a, i) => ({ name: unique(text(a.name).slice(0, 120) || `Advert ${i + 1}`), platform: oneOf(AD_PLATFORMS, a.platform, "Other"), text: text(a.text), targeting: text(a.targeting).slice(0, 1000) || undefined }));
  const sales: SalesInput[] = rawSales.map((s, i) => ({ name: unique(text(s.name).slice(0, 120) || `Sales document ${i + 1}`), kind: oneOf(SALES_KINDS, s.kind, "Other"), text: text(s.text) }));
  if (!url && !ads.length && !sales.length) return { ok: false, error: "Add a website, an advert or a sales document to audit." };

  const longAd = ads.find((a) => a.text.length > LIMITS.adText);
  if (longAd) return { ok: false, error: `“${longAd.name}” is too long for an advert. Add it as a sales document instead.` };
  const longDoc = sales.find((s) => s.text.length > LIMITS.salesText);
  if (longDoc) return { ok: false, error: `“${longDoc.name}” is over ${LIMITS.salesText.toLocaleString("en-GB")} characters. Split it into parts.` };
  if ([...ads, ...sales].reduce((n, x) => n + x.text.length, 0) > LIMITS.total) return { ok: false, error: "That is too much text for one audit. Remove a document and try again." };
  return { ok: true, value: { company, sector: oneOf(SECTORS, b.sector, "General"), url, ads, sales } };
}
