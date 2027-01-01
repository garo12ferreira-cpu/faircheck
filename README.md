# FairCheck

**Find out what is costing you clients.**

FairCheck audits a company's website, adverts and sales material for bias and other flaws that make buyers leave. It writes a detailed report: where each problem is, why it loses clients, and how to fix it.

| Material | Input | Examples of what it checks |
|---|---|---|
| **Website** | An address. The home page and up to five main pages are read | Contact routes, dead links, phone setup, accessibility, privacy and tracking, exclusionary forms and wording, unsupported claims |
| **Adverts** | Text and audience settings | Claims, platform limits and policies, discriminatory targeting, missing call to action |
| **Sales material** | PDF, Word, PowerPoint or pasted text | Assumptions about the buyer, missing proof, leftover blanks, no next step |

## How it works

1. **Fixed checks** (`lib/audit/`). Deterministic TypeScript: the same input always gives the same report. Checks that depend on something being *missing* are skipped when a page has too little content to judge.
2. **AI review** (`lib/audit/ai-review.ts`). An OpenAI model adds issues that need judgement and sets aside wording findings that are harmless in context. A finding is kept only if its quotation appears word for word in the material.
3. **Report** (`lib/audit/report-html.ts`). One renderer for the app, the download and the PDF.

If the AI review fails, the report still contains the fixed checks and says so.

**Limits.** Most wording rules are English. Spanish, Portuguese, French and German have a small set of bias rules, and other languages get structural checks plus the AI review. Pages built entirely in the browser cannot be read. FairCheck points out risks. It is not legal advice.

## Getting started

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run dev                  # http://localhost:3000
```

| Variable | Needed for |
|---|---|
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | Sign-in |
| `OPENAI_API_KEY`, `OPENAI_MODEL` | AI review (optional, model defaults to `gpt-4o`) |
| `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Saved history (optional) |

History uses the existing `audits` table, with the report stored as JSON in `result`. No migration is needed.

## Tests

`npm test` runs the labelled cases in `tests/cases.ts`, plus tests for the crawler, file reading, the report and the AI merge. About half the labelled cases are harmless lookalikes that must *not* be flagged.

## Adding a check

Wording rules live in `lib/audit/copy-rules.ts`, website checks in `website.ts`, advert and sales checks in `materials.ts`. Give each one a reason in terms of lost clients, a fix, and two cases in `tests/cases.ts`: one it must catch and one lookalike it must ignore. Citations come from `authorities.ts`, where each entry states its scope.

Built by Gabriel Ferreira.
