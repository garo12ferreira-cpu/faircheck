// Shared types for the FairCheck audit engine. Pure TypeScript, safe to import
// from both the browser and the server.

export type Material = "website" | "ad" | "sales";

export const SEVERITY_ORDER = ["critical", "high", "medium", "low"] as const;
export type Severity = (typeof SEVERITY_ORDER)[number];

/** confirmed = read directly from the material; probable = needs a human to confirm the context. */
export type Confidence = "confirmed" | "probable";

export const DIMENSIONS = [
  "Bias and inclusion",
  "Accessibility",
  "Trust and credibility",
  "Clarity of message",
  "Path to purchase",
  "Legal and compliance",
  "Visibility and technical",
] as const;
export type Dimension = (typeof DIMENSIONS)[number];

export type Effort = "Under an hour" | "A few hours" | "A few days";

export type Evidence = {
  /** Text copied word for word from the material (or a short factual observation when `observed`). */
  quote: string;
  where: string;
  observed?: boolean;
};

export type Finding = {
  id: string;
  ruleId: string;
  source: "rule" | "ai";
  material: Material;
  /** Which website, ad or document this belongs to. */
  asset: string;
  dimension: Dimension;
  severity: Severity;
  confidence: Confidence;
  title: string;
  /** Why this costs the company clients. */
  impact: string;
  evidence: Evidence[];
  /** How many times it occurs; evidence shows at most a few of them. */
  occurrences: number;
  fix: string;
  /** Replacement wording or code. */
  example?: string;
  authorities: string[];
  effort: Effort;
};

export type RawFinding = Omit<Finding, "id" | "source" | "asset" | "material">;

/** A block of readable text and where it was found. */
export type TextBlock = {
  text: string;
  where: string;
  kind: "heading" | "body" | "action" | "label";
  /** Someone else's words (a testimonial or quotation), so copy rules leave it alone. */
  quoted?: boolean;
};

export type PageInput = {
  url: string;
  html: string;
  status?: number;
  /** Response headers, lower-cased names. */
  headers?: Record<string, string>;
};

export type SiteInput = {
  requestedUrl: string;
  pages: PageInput[];
  /** Internal links the crawler requested that came back 404 or 410. */
  brokenLinks?: { url: string; status: number; from: string }[];
  /** When the pages were captured. Defaults to now. */
  capturedAt?: string;
};

export const AD_PLATFORMS = ["Google Search", "Facebook / Instagram", "LinkedIn", "TikTok", "Print or outdoor", "Radio or video script", "Other"] as const;
export type AdPlatform = (typeof AD_PLATFORMS)[number];

export const SALES_KINDS = ["Sales email", "Pitch deck", "Brochure", "Call script", "Proposal", "Other"] as const;
export type SalesKind = (typeof SALES_KINDS)[number];

export const SECTORS = ["General", "Jobs and recruitment", "Housing and property", "Credit and finance", "Health and wellness", "Shop"] as const;
export type Sector = (typeof SECTORS)[number];

export type AdInput = { name: string; platform: AdPlatform; text: string; targeting?: string };
export type SalesInput = { name: string; kind: SalesKind; text: string };

export type AuditInput = {
  company: string;
  sector?: Sector;
  site?: SiteInput;
  ads?: AdInput[];
  sales?: SalesInput[];
  /** Used to judge whether dates are stale. Defaults to now. */
  asOf?: string;
};

export type AssetSummary = {
  material: Material;
  name: string;
  detail: string;
  language: string;
  words: number;
  /** False when the material could not be read well enough to judge. */
  assessed: boolean;
  note?: string;
};

export type PassedCheck = { ruleId: string; label: string; asset: string };

export type AuditReport = {
  version: 3;
  reference: string;
  company: string;
  sector: Sector;
  createdAt: string;
  verdict: "Serious problems" | "Needs work" | "Minor issues" | "In good shape" | "Not assessed";
  /** 0 to 100, or null when nothing could be assessed. */
  score: number | null;
  dimensionScores: { dimension: Dimension; score: number | null; findings: number }[];
  summary: string;
  aiReviewed: boolean;
  assets: AssetSummary[];
  findings: Finding[];
  /** Rule findings the AI reviewer judged to be harmless in context. */
  dismissed: { title: string; asset: string; note: string }[];
  passed: PassedCheck[];
  limitations: string[];
};
