// The wording of the public pages. Edits made at /edit are saved in the database
// and replace these. The shape of DEFAULTS is also the rule for what may be saved.

export type Row = { title: string; body: string };

export const DEFAULTS = {
  home: {
    title: "Find out what is costing you clients.",
    lead: "FairCheck audits your website, adverts and sales material for bias and other flaws that make buyers leave. You get a detailed report on where each one is and how to fix it.",
    readsTitle: "What it reads",
    reads: [
      { title: "Website", body: "Give the address. FairCheck reads the home page and the main pages for missing contact details, dead links, forms that turn people away, pages a phone or a screen reader cannot use, and claims nobody believes." },
      { title: "Adverts", body: "Paste the words and the audience settings. It checks for promises you cannot prove, wording that shuts people out, platform rules, and whether the reader knows what to do next." },
      { title: "Sales material", body: "Upload decks, brochures, proposals, emails and call scripts. It looks for assumptions about who the buyer is, missing proof, leftover blanks and endings that ask for nothing." },
    ] as Row[],
    reportTitle: "A report you can act on",
    reportBody: "Written like a legal memo: summary, evidence, reasoning, remedy. Every finding quotes your own material, and the action plan puts the urgent fixes first.",
    parts: [
      { title: "Where", body: "The exact sentence, field or line of code, and the page it is on." },
      { title: "Why it costs you clients", body: "Who leaves at that point, and what they think when they do." },
      { title: "How to fix it", body: "The change to make, replacement wording and how long it takes." },
      { title: "Rules and standards", body: "The law, accessibility standard or platform policy involved, and where it applies." },
    ] as Row[],
    trustTitle: "Two reviewers, and neither is taken on trust",
    trustBody: "Fixed checks run first and give the same answer every time. Then an AI reviewer reads for tone and context. Its findings count only if the words it quotes really are in your material.",
  },
  about: {
    title: "About us",
    lead: "FairCheck was built by Gabriel Ferreira. It helps companies see their website, adverts and sales material the way a careful client sees them, including the client who left without saying why.",
    rows: [
      { title: "What we do", body: "We audit the material a company uses to win clients. We look for bias, claims nobody believes, missing information and anything else that makes a buyer leave. Then we write a report on where each problem is and how to fix it." },
      { title: "Who it is for", body: "Any company that sells through a website, adverts or sales documents. It suits small companies in particular, because few of them have a lawyer, an accessibility specialist and a copywriter to check every page." },
      { title: "What we stand by", body: "Every finding shows its evidence, so you can check it yourself. When something depends on context, the report says so. When we cannot read a page, we tell you and do not guess." },
      { title: "What we are not", body: "We are not a law firm, and a report is not legal advice. It shows you the risks and the rules behind them, so you know what to fix and what to ask a lawyer." },
    ] as Row[],
  },
  objective: {
    title: "Our objective",
    lead: "We want no company to lose a client over a problem it could have fixed, and no client to be turned away by careless or biased wording.",
    rows: [
      { title: "Find what drives clients away", body: "Most people who leave a website never explain why. We look for the reasons they would give: a promise with no proof, a form they cannot complete, a sentence that was clearly not written for them." },
      { title: "Make selling fairer", body: "Bias in an advert or a form is often an accident. It still tells people they are not welcome. We point to the exact words and suggest wording that includes them." },
      { title: "Give small companies expert-level detail", body: "A report should read like the work of a careful professional: evidence, reasoning, the rules that apply and a clear remedy, in language anyone can follow." },
      { title: "Lead to action", body: "A list of faults helps nobody. Each report includes a plan that puts the urgent fixes first and says roughly how long each one takes." },
    ] as Row[],
  },
  how: {
    title: "How it works",
    lead: "You give FairCheck the material you use to win clients. It gives you a report on what is costing you clients, where each problem is and how to fix it.",
    rows: [
      { title: "Create an account", body: "Sign up and open a new audit. Enter your company name and sector, because jobs, housing and finance have stricter rules on wording." },
      { title: "Add your material", body: "Give your website address, paste your adverts, and upload decks, brochures, proposals, emails or call scripts. One item is enough to start." },
      { title: "Fixed checks run", body: "FairCheck reads the home page and up to five main pages of your website, then tests everything against the same set of checks for bias, trust, clarity, accessibility, legal risk and the path to buying." },
      { title: "An AI reviewer reads it too", body: "It looks for problems of tone and context that fixed checks miss. Its findings count only if the words it quotes really are in your material." },
      { title: "You get the report", body: "It has a summary, every finding with its evidence and fix, an action plan and the rules cited. You can print it, save it as a PDF or download it." },
      { title: "Fix, then check again", body: "Work through the action plan and run a new audit to see what is left. Your past reports stay in your history until you delete them." },
    ] as Row[],
    dataTitle: "What happens to your material",
    dataBody: "Uploaded files are opened on your own computer, and only their text is sent to us. The text is also sent to OpenAI for the AI review. Your report, which quotes parts of the material, is saved to your account.",
  },
  footer: { left: "FairCheck, built by Gabriel Ferreira.", right: "FairCheck points out risks. It isn't legal advice." },
};

export type SiteContent = typeof DEFAULTS;
export type PageKey = keyof SiteContent;

const MAX_TEXT = 3000;
export const MAX_ROWS = 15;

/** Keeps only known fields. Returns a sentence about the first problem, or the clean content. */
export function parseContent(input: unknown): { ok: true; value: SiteContent } | { ok: false; error: string } {
  const text = (v: unknown, name: string) => {
    if (typeof v !== "string" || !v.trim()) throw new Error(`${name} is empty.`);
    if (v.length > MAX_TEXT) throw new Error(`${name} is longer than ${MAX_TEXT} characters.`);
    return v.trim();
  };
  try {
    const value = Object.fromEntries(Object.entries(DEFAULTS).map(([page, fields]) => {
      const given = ((input as Record<string, unknown> | null)?.[page] ?? {}) as Record<string, unknown>;
      return [page, Object.fromEntries(Object.entries(fields).map(([key, standard]) => {
        const name = `${PAGE_LABELS[page as PageKey]}: ${FIELD_LABELS[key] ?? key}`;
        if (typeof standard === "string") return [key, text(given[key], name)];
        const list = given[key];
        if (!Array.isArray(list) || !list.length) throw new Error(`${name} needs at least one entry.`);
        if (list.length > MAX_ROWS) throw new Error(`${name} can have at most ${MAX_ROWS} entries.`);
        return [key, list.map((r, i) => ({ title: text(r?.title, `${name}, heading ${i + 1}`), body: text(r?.body, `${name}, text ${i + 1}`) }))];
      }))];
    })) as SiteContent;
    return { ok: true, value };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export const PAGE_LABELS: Record<PageKey, string> = { home: "Home", about: "About us", objective: "Our objective", how: "How it works", footer: "Footer" };
export const FIELD_LABELS: Record<string, string> = {
  title: "Page heading", lead: "Introduction", rows: "Sections", readsTitle: "“What it reads” heading", reads: "“What it reads” tabs",
  reportTitle: "Report section heading", reportBody: "Report section text", parts: "Parts of the report", trustTitle: "Last section heading", trustBody: "Last section text",
  dataTitle: "Privacy section heading", dataBody: "Privacy section text", left: "Left side", right: "Right side",
};
