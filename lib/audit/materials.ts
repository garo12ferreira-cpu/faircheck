// Checks for adverts and sales materials, on top of the shared wording rules.

import { clip } from "./html";
import { runCopyRules, sentences } from "./copy-rules";
import { detectLanguage } from "./language";
import { countWords, proseChecks, type MaterialResult } from "./website";
import type { AdInput, AssetSummary, Material, PassedCheck, RawFinding, SalesInput, Sector, TextBlock } from "./types";

const MERGE = /\{\{[^}]{1,40}\}\}|\{(?:first|last|company|name)[^}]{0,20}\}|\[(?:insert|your|client|customer|company|first ?name|last ?name|name|date|price|amount|product|city|x+)[^\]]{0,30}\]|<<[^>]{1,30}>>|\bX{3,}\b|\blorem ipsum\b|\bTBC\b|\bTBD\b|%(?:FIRST|LAST)?_?NAME%/i;
const CTA = /\b(?:call|ring|phone|email|e-mail|text|message|whatsapp|visit|book|buy|shop|order|reserve|schedule|reply|sign (?:up|here|below)|register|subscribe|download|try|get (?:a|your|started|in touch)|start|apply|contact|request|claim|join|donate|see (?:the|our|how)|learn more|find out|compare|choose|pick|click|tap|scan|come (?:in|see|by)|let['’]?s (?:talk|meet|set)|next steps?|are you (?:free|available)|would (?:\w+ ){1,3}(?:work|suit)|can we (?:talk|meet|speak)|shall we)\b|https?:\/\/|www\.|\b[\w-]+\.(?:com|co\.uk|org|net|io)\b/i;
const CTA_OTHER = /llama|reserva|compra|pide|solicita|escr[ií]be|visita|contacta|agenda|ligue|compre|pe[çc]a|agende|fale|acesse|appele|r[ée]serve|achete|command|demande|contacte|visitez|kaufen|bestellen|buchen|anrufen|rufen|jetzt|kontakt|besuch|chiama|prenota|acquista|ordina|scopri|bel |bestel|koop|boek|https?:\/\/|www\./i;
const PROOF = /\d+(?:[.,]\d+)?\s?%|[$£€¥]\s?\d|\b\d[\d,.]*\+?\s(?:clients?|customers?|companies|businesses|teams?|firms?|users?|years?|projects?|reviews?|stars?|hours?|days?|weeks?|minutes?|people|offices|shops|stores|sites|staff|employees)\b|\bcase study\b|\btestimonials?\b|\brated\b|\bsince (?:19|20)\d\d\b|[“"][^”"]{25,}[”"]\s*[-–—,]|\b(?:clients|customers) (?:include|such as|like)\b/i;
const TARGET_PROTECTED = /\b(?:(?:men|women|males?|females?) only|only (?:men|women)|age[sd]? ?:? ?\d\d ?(?:-|–|to) ?\d\d|under \d\d|over \d\d|exclude (?:\w+ ){0,3}(?:women|men|african|hispanic|asian|muslims?|jew\w*|christians?|parents|disabled|over|older)|(?:whites?|christians?|muslims?) only|zip codes?|postcodes?|by (?:race|religion|ethnicity|gender|age))\b/i;
const PERSONAL = /\b(?:are you|you['’]re|you are|for (?:other|fellow)) (?:a |an )?(?:depressed|anxious|overweight|obese|fat|bald|broke|bankrupt|in debt|divorced|lonely|single(?: and)?|gay|lesbian|trans|christian|muslim|jewish|black|asian|hispanic|disabled|diabetic|addicted|over \d\d|under \d\d|unemployed|pregnant|infertile)\b|\b(?:your|suffering from your) (?:depression|debt problem|obesity|bankruptcy|criminal record|disability|eating disorder)\b/i;

const obsv = (quote: string, where: string) => ({ quote, where, observed: true });

function lineBlocks(text: string): TextBlock[] {
  const out: TextBlock[] = [];
  let section = "";
  text.split(/\r?\n/).forEach((raw, i) => {
    const marker = raw.match(/^\[((?:Slide|Page|Sheet) \d+)\]$/i);
    if (marker) {
      section = marker[1];
      return;
    }
    const line = raw.replace(/^[\s•*\-–—▪●]+/, "").trim();
    if (line) out.push({ text: line, where: section || `line ${i + 1}`, kind: "body" });
  });
  return out;
}

/** Wrapped lines are joined so that a sentence split over two lines is still read as one. */
function paragraphs(blocks: TextBlock[]): TextBlock[] {
  const out: TextBlock[] = [];
  for (const b of blocks) {
    const prev = out[out.length - 1];
    if (prev && prev.text.length > 55 && !/[.!?:;)”"]$/.test(prev.text) && /^[a-z0-9(]/.test(b.text)) prev.text += ` ${b.text}`;
    else out.push({ ...b });
  }
  return out;
}

function start(material: Material, name: string, detail: string, text: string) {
  const blocks = paragraphs(lineBlocks(text));
  const all = blocks.map((b) => b.text).join("\n");
  const language = detectLanguage(all);
  const words = countWords(all);
  const asset: AssetSummary = { material, name, detail, language, words, assessed: true };
  return { blocks, all, language, words, asset };
}

function shared(name: string, material: Material, blocks: TextBlock[], language: string, sector: Sector, findings: RawFinding[], passed: PassedCheck[], limitations: string[]) {
  // A four-line advert is often too short for detection, so unidentified text gets the English rules.
  const lang = language === "und" ? "en" : language;
  const copy = runCopyRules(blocks, { material, language: lang, sector });
  findings.push(...copy.findings);
  const hit = new Set(copy.findings.map((f) => f.ruleId));
  for (const r of copy.ran) if (!hit.has(r.id)) passed.push({ ruleId: r.id, label: `No instance of: ${r.title.toLowerCase()}`, asset: name });
  if (lang !== "en") limitations.push(`${name}: most wording rules are written for English, so the automatic review of this text is limited.`);

  const merge = blocks.filter((b) => MERGE.test(b.text));
  if (merge.length) findings.push({
    ruleId: "copy-placeholder", dimension: "Trust and credibility", severity: material === "ad" ? "critical" : "high", confidence: "confirmed", title: "An unfilled blank was left in the text",
    impact: "Nothing says “mass mailing” faster. The reader sees that the message was not written for them.",
    evidence: merge.slice(0, 5).map((b) => ({ quote: clip(b.text), where: b.where })), occurrences: merge.length,
    fix: "Fill in every blank, and send yourself a test before it goes out. Set a fallback for each merge field.", example: "Hi {{first_name}} → Hi {{first_name|there}}", authorities: [], effort: "Under an hour",
  });
  else passed.push({ ruleId: "copy-placeholder", label: "No unfilled blanks", asset: name });

  const shouting = blocks.filter((b) => {
    const caps = b.text.match(/\b[A-ZÀ-Ý]{4,}\b/g) ?? [];
    return /[!?]{2,}/.test(b.text) || (caps.length >= 4 && caps.length / Math.max(1, countWords(b.text)) > 0.5 && countWords(b.text) >= 5) || (b.text.match(/!/g) ?? []).length >= 3;
  });
  if (shouting.length) findings.push({
    ruleId: "tone-shouting", dimension: "Trust and credibility", severity: "low", confidence: "confirmed", title: "Capitals and exclamation marks do the shouting",
    impact: "Readers link this style with junk mail. Google Ads also rejects adverts for it.", evidence: shouting.slice(0, 4).map((b) => ({ quote: clip(b.text), where: b.where })), occurrences: shouting.length,
    fix: "Use sentence case and full stops. Let the offer carry the weight.", authorities: material === "ad" ? ["google-editorial"] : [], effort: "Under an hour",
  });
  else passed.push({ ruleId: "tone-shouting", label: "The text does not shout", asset: name });
  return lang;
}

export function auditAd(ad: AdInput, company: string, sector: Sector): MaterialResult {
  const { blocks, all, language, words, asset } = start("ad", ad.name, `${ad.platform} advert`, ad.text);
  const findings: RawFinding[] = [];
  const passed: PassedCheck[] = [];
  const limitations: string[] = [];
  if (words < 3) return { asset: { ...asset, assessed: false, note: "There was too little text to assess." }, findings, passed, limitations: [`${ad.name}: there was too little text to assess.`], text: blocks };
  const lang = shared(ad.name, "ad", blocks, language, sector, findings, passed, limitations);

  if (lang === "en" ? !CTA.test(all) : !CTA_OTHER.test(all) && !CTA.test(all)) findings.push({
    ruleId: "ad-no-action", dimension: "Path to purchase", severity: "high", confidence: lang === "en" ? "confirmed" : "probable", title: "The advert does not say what to do next",
    impact: "You paid for the attention, and the reader has nowhere to take it.", evidence: [obsv("No instruction, phone number or web address was found in the text", "whole advert")], occurrences: 1,
    fix: "End with one action and the place to do it.", example: "Book a free survey at hartleyplumbing.co.uk", authorities: [], effort: "Under an hour",
  });
  else passed.push({ ruleId: "ad-no-action", label: "The advert asks for an action", asset: ad.name });

  if (lang === "en" && !PROOF.test(all) && !/\b(?:free|save|no fee|same[- ]day|next[- ]day|open|delivered|near|in [A-Z][a-z]+|from \d|\d)\b/.test(all)) findings.push({
    ruleId: "ad-no-specifics", dimension: "Clarity of message", severity: "medium", confidence: "probable", title: "The advert gives no concrete reason to choose you",
    impact: "Without a price, place, time or result, it reads the same as the advert above and below it.", evidence: [{ quote: clip(all.replace(/\n/g, " ")), where: "whole advert" }], occurrences: 1,
    fix: "Add one fact a rival could not copy: a price, a time, a place, a number of customers.", example: "Boiler repair in Leeds, usually the same day. £85 call-out, no hidden extras. (use your own figures)", authorities: [], effort: "Under an hour",
  });
  else if (lang === "en") passed.push({ ruleId: "ad-no-specifics", label: "The advert gives a concrete reason", asset: ad.name });

  if (ad.platform === "Google Search") {
    const long = blocks.map((b) => {
      const m = b.text.match(/^(headline|title|description|desc)\s*\d*\s*:\s*(.+)$/i);
      if (!m) return null;
      const limit = /^(?:headline|title)/i.test(m[1]) ? 30 : 90;
      return [...m[2]].length > limit ? { quote: b.text, where: `${b.where}: ${[...m[2]].length} characters, limit ${limit}` } : null;
    }).filter((x) => x !== null);
    if (long.length) findings.push({
      ruleId: "ad-length", dimension: "Visibility and technical", severity: "high", confidence: "confirmed", title: "Text is longer than Google allows", impact: "Google will not accept these lines, so the advert cannot run as written.",
      evidence: long.slice(0, 5), occurrences: long.length, fix: "Keep headlines to 30 characters and descriptions to 90, counting spaces.", authorities: ["google-rsa"], effort: "Under an hour",
    });
    else if (blocks.some((b) => /^(headline|title|description|desc)\s*\d*\s*:/i.test(b.text))) passed.push({ ruleId: "ad-length", label: "Text fits Google’s limits", asset: ad.name });
  }

  if (ad.platform === "Facebook / Instagram" && lang === "en") {
    const personal = blocks.flatMap((b) => sentences(b.text).filter((s) => PERSONAL.test(s)).map((s) => ({ quote: clip(s), where: b.where })));
    if (personal.length) findings.push({
      ruleId: "ad-personal", dimension: "Legal and compliance", severity: "high", confidence: "confirmed", title: "The advert tells readers something personal about themselves",
      impact: "Meta rejects adverts that state or imply a reader’s health, finances, religion, age or similar traits. Readers also find it unsettling.", evidence: personal.slice(0, 4), occurrences: personal.length,
      fix: "Describe the service, not the reader.", example: "Before: “Are you depressed?”  After: “Talk to a licensed therapist this week.”", authorities: ["meta-attributes"], effort: "Under an hour",
    });
    else passed.push({ ruleId: "ad-personal", label: "The advert does not label the reader", asset: ad.name });
  }

  const regulated = sector === "Jobs and recruitment" || sector === "Housing and property" || sector === "Credit and finance";
  if (ad.targeting?.trim()) {
    if (TARGET_PROTECTED.test(ad.targeting) && (regulated || /\bexclud|only\b|race|religion|ethnic/i.test(ad.targeting))) findings.push({
      ruleId: "ad-targeting", dimension: "Bias and inclusion", severity: regulated ? "critical" : "medium", confidence: regulated ? "confirmed" : "probable", title: "The audience settings leave out a protected group",
      impact: regulated ? "For jobs, housing and credit, choosing who sees an advert by age, gender or area can be unlawful in itself, and the platforms restrict it. You also pay to hide the offer from qualified people." : "People outside the setting never see the offer, so you cannot learn whether they would have bought.",
      evidence: [{ quote: clip(ad.targeting), where: "audience settings" }], occurrences: 1, fix: regulated ? "Use the platform’s special category for jobs, housing or credit, and remove age, gender and narrow location filters." : "Target interests or needs. If you keep the filter, test it against a broad audience first.",
      authorities: ["meta-discrimination", ...(sector === "Housing and property" ? ["fha"] : sector === "Jobs and recruitment" ? ["title-vii", "adea"] : [])], effort: "Under an hour",
    });
    else passed.push({ ruleId: "ad-targeting", label: "The audience settings do not leave out a protected group", asset: ad.name });
  }

  const brand = company.toLowerCase().replace(/\b(?:ltd|llc|inc|gmbh|limited|plc|co|sa|srl|bv|the)\b\.?/g, "").trim().split(/\s+/)[0] ?? "";
  if (brand.length >= 3 && ad.platform !== "Google Search") {
    if (!all.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "").includes(brand.replace(/[^\p{L}\p{N}]/gu, ""))) findings.push({
      ruleId: "ad-no-brand", dimension: "Trust and credibility", severity: "low", confidence: "probable", title: "Your company name does not appear in the advert text", impact: "People who notice the advert but do not act today cannot look you up tomorrow.",
      evidence: [obsv(`“${company}” was not found in the text`, "whole advert")], occurrences: 1, fix: "Name the company once, unless the picture or logo already does.", authorities: [], effort: "Under an hour",
    });
    else passed.push({ ruleId: "ad-no-brand", label: "The advert names the company", asset: ad.name });
  }
  return { asset, findings, passed, limitations, text: blocks };
}

export function auditSales(doc: SalesInput, sector: Sector, asOf: Date): MaterialResult {
  const { blocks, all, language, words, asset } = start("sales", doc.name, doc.kind, doc.text);
  const findings: RawFinding[] = [];
  const passed: PassedCheck[] = [];
  const limitations: string[] = [];
  if (words < 10) return { asset: { ...asset, assessed: false, note: "There was too little text to assess. A scanned document contains pictures of words, which FairCheck cannot read." }, findings, passed, limitations: [`${doc.name}: there was too little text to assess.`], text: blocks };
  const lang = shared(doc.name, "sales", blocks, language, sector, findings, passed, limitations);
  const en = lang === "en";
  const push = (id: string, ok: string, f: Omit<RawFinding, "ruleId" | "occurrences" | "authorities"> & { occurrences?: number; authorities?: string[] } | false) => {
    if (f) findings.push({ ruleId: id, occurrences: f.evidence.length, authorities: [], ...f });
    else passed.push({ ruleId: id, label: ok, asset: doc.name });
  };

  const tail = blocks.slice(-Math.max(4, Math.ceil(blocks.length * 0.4))).map((b) => b.text).join("\n");
  const asks = en ? CTA.test(tail) : CTA_OTHER.test(tail) || CTA.test(tail);
  push("sales-no-next-step", "It ends with a next step", !asks && {
    dimension: "Path to purchase", severity: "high", confidence: en ? "confirmed" : "probable", title: "It ends without asking for anything", impact: "A persuaded buyer does not know what happens next, so nothing does.",
    evidence: [{ quote: clip(blocks[blocks.length - 1].text), where: `${blocks[blocks.length - 1].where} (last line)` }], fix: "Close with one small, dated step.", example: "Are you free for 20 minutes on Tuesday at 10? I will bring the cost breakdown.", effort: "Under an hour",
  });

  if (en && words >= 60) push("sales-no-proof", "It includes evidence", !PROOF.test(all) && {
    dimension: "Trust and credibility", severity: "high", confidence: "confirmed", title: "It makes claims without a single number, client or quote", impact: "Buyers have to defend the choice to someone else. Without evidence they have nothing to repeat.",
    evidence: [obsv(`No figure, named client, case study or quotation was found in ${words} words`, "whole document")], fix: "Add one result with its context, one named client and one quotation, with permission.",
    example: "“They cut our invoicing time from three days to four hours.” Ana Lima, finance manager, Lima Foods (use a real client)", authorities: ["ftc-substantiation"], effort: "A few hours",
  });

  if (doc.kind === "Sales email") {
    const subject = blocks.find((b) => /^subject\s*:/i.test(b.text));
    const body = all.replace(/^subject\s*:.*$/im, "");
    const s = subject?.text.replace(/^subject\s*:\s*/i, "") ?? "";
    if (subject) push("email-subject", "The subject line is short enough to read on a phone", [...s].length > 60 && {
      dimension: "Clarity of message", severity: "medium", confidence: "confirmed", title: `The subject line is ${[...s].length} characters long`, impact: "Phones cut it off, usually before the part that matters.", evidence: [{ quote: clip(s), where: subject.where }],
      fix: "Keep it under about 50 characters and put the reader’s benefit first.", example: "Cutting your packaging costs", effort: "Under an hour",
    });
    if (subject) push("email-fake-reply", "The subject line is honest", /^(?:re|fwd?)\s*:/i.test(s) && {
      dimension: "Legal and compliance", severity: "high", confidence: "probable", title: "The subject line pretends to be a reply", impact: "The reader opens it, sees the trick, and never opens another. Misleading subject lines also breach US email law.", evidence: [{ quote: s, where: subject.where }],
      fix: "Remove “Re:” or “Fwd:” unless there was an earlier message.", authorities: ["canspam", "ucpd"], effort: "Under an hour",
    });
    const n = countWords(body);
    push("email-long", "The email is short enough to read", n > 250 && {
      dimension: "Clarity of message", severity: "medium", confidence: "confirmed", title: `The email is ${n} words long`, impact: "A first email gets a few seconds. The offer is lost in the middle.", evidence: [obsv(`${n} words, not counting the subject line`, "whole email")],
      fix: "Cut it to about 125 words: their problem, one proof, one question.", effort: "A few hours",
    });
    if (en) push("email-optout", "The reader can opt out", !/unsubscribe|opt[- ]?out|stop receiving|no longer (?:wish|want)|(?:rather|prefer) (?:not|i didn)|reply ["“']?(?:no|stop)|let me know and i(?:['’]ll| will) (?:stop|not)|won['’]t (?:write|contact|email) (?:you )?again/i.test(all) && {
      dimension: "Legal and compliance", severity: "medium", confidence: "probable", title: "There is no way to opt out", impact: "Readers who cannot opt out press “spam” instead, and that hurts delivery to everyone else.", evidence: [obsv("No unsubscribe link or opt-out sentence was found", "whole email")],
      fix: "Add one plain sentence. Commercial email to US readers also needs your postal address.", example: "If this isn’t useful, reply “no” and I won’t write again.", authorities: ["canspam"], effort: "Under an hour",
    });
  } else {
    const hasContact = /[\w.+-]+@[\w-]+\.\w{2,}|https?:\/\/|www\.|\b[\w-]+\.(?:com|co\.\w\w|org|net|io|de|fr|es|pt|br|it|nl|eu)\b|(?:\+|\b0|\()\d[\d\s().-]{7,}/i.test(all);
    if (doc.kind !== "Call script") push("sales-no-contact", "It includes contact details", !hasContact && {
      dimension: "Path to purchase", severity: "high", confidence: "confirmed", title: "There are no contact details", impact: "Decks and brochures get forwarded. The person who receives it second cannot reach you.", evidence: [obsv("No email address, phone number or web address was found", "whole document")],
      fix: "Put a name, phone number and email on the first and last page.", effort: "Under an hour",
    });
  }

  if (en && doc.kind === "Call script") {
    const he = blocks.filter((b) => /\b(?:if|when|once|unless|whether|that|tell|ask|offer|give) (?:he|she|him|her)\b|\b(?:he|she) (?:is|says|asks|will|wants)\b/i.test(b.text) && !/he or she|she or he|him or her/i.test(b.text));
    if (he.length && !findings.some((f) => f.ruleId === "bias-generic-he")) push("bias-generic-he", "", {
      dimension: "Bias and inclusion", severity: "medium", confidence: "probable", title: "The script assumes the buyer is one gender", impact: "Callers repeat what they read. The wrong pronoun in the first minute is hard to recover from.",
      evidence: he.slice(0, 4).map((b) => ({ quote: clip(b.text), where: b.where })), fix: "Write “the owner”, “they” or the person’s name.", example: "If he is busy → If they are busy", effort: "Under an hour",
    });
  }

  const slides = new Map<string, number>();
  if (doc.kind === "Pitch deck") for (const b of blocks) if (/^slide/i.test(b.where)) slides.set(b.where, (slides.get(b.where) ?? 0) + countWords(b.text));
  if (slides.size) {
    const heavy = [...slides].filter(([, n]) => n > 100);
    push("deck-heavy", "Slides are light enough to follow", heavy.length > 0 && {
      dimension: "Clarity of message", severity: "medium", confidence: "confirmed", title: `${heavy.length} ${heavy.length === 1 ? "slide has" : "slides have"} more than 100 words`, impact: "People cannot read and listen at once. They read, and miss what you say.",
      evidence: heavy.slice(0, 5).map(([w, n]) => obsv(`${n} words`, w)), occurrences: heavy.length, fix: "One idea for each slide. Move the detail to a leave-behind document.", effort: "A few hours",
    });
  }

  const year = asOf.getFullYear();
  const old = blocks.filter((b) => {
    const m = b.text.match(/\b(?:prices?|rates?|valid|offer|brochure|catalogue|catalog|edition|price list|updated|©|copyright)\b[^.]{0,40}\b(20\d\d)\b/i);
    return m && year - +m[1] >= 1 && !/\bsince\b/i.test(b.text);
  });
  push("sales-stale", "No out-of-date prices or editions", old.length > 0 && {
    dimension: "Trust and credibility", severity: "medium", confidence: "probable", title: "It carries an old date", impact: "The buyer cannot tell which prices and terms still hold, so they wait or ask someone else.", evidence: old.slice(0, 3).map((b) => ({ quote: clip(b.text), where: b.where })),
    fix: "Update the date and check every price beside it.", effort: "Under an hour",
  });

  if (en) {
    const style = proseChecks(blocks.filter((b) => countWords(b.text) >= 6), "whole document");
    if (style.proseWords >= 150) {
      if (style.reading) findings.push(style.reading);
      else passed.push({ ruleId: "clarity-reading", label: "The text is easy to read", asset: doc.name });
    }
    const we = (all.match(/\b(?:we|our|us)\b/gi) ?? []).length;
    const you = (all.match(/\b(?:you|your)\b/gi) ?? []).length;
    push("clarity-about-us", "It talks about the buyer", we >= 6 && we / Math.max(1, you) >= 3 && {
      dimension: "Clarity of message", severity: "medium", confidence: "confirmed", title: `It says “we” and “our” ${we} times and “you” and “your” ${you} ${you === 1 ? "time" : "times"}`, impact: "Buyers care about their own problem first. This spends their attention on your company.",
      evidence: blocks.filter((b) => /^(?:we|our)\b/i.test(b.text)).slice(0, 4).map((b) => ({ quote: clip(b.text), where: b.where })).concat([]).slice(0, 4), occurrences: we,
      fix: "Open with the buyer’s situation, then say what changes for them.", example: "Before: “We are a leading logistics firm.”  After: “Your parcels leave the same day, even when you order at 5 pm.”", authorities: ["plain"], effort: "A few hours",
    });
  }
  for (const f of findings) if (!f.evidence.length) f.evidence = [obsv("Counted across the whole text", "whole document")];
  return { asset, findings, passed, limitations, text: blocks };
}
