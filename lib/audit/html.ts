// Turns a web page into readable text blocks, each with a location a person can find.

import * as cheerio from "cheerio";
import type { AnyNode, Element } from "domhandler";
import type { TextBlock } from "./types";

export type Dom = cheerio.CheerioAPI;

export const clean = (s: string) => s.replace(/[\s\u00a0\u200b]+/g, " ").trim();
export const clip = (s: string, n = 220) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);

const SKIP = new Set(["script", "style", "noscript", "template", "svg", "iframe", "head", "code", "pre", "object"]);
const BLOCK = new Set(
  "address article aside blockquote body br button dd details dialog div dl dt fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 header hr legend li main nav ol option p section select summary table tbody td tfoot th thead tr ul label".split(" "),
);
const QUOTE_HINT = /testimonial|review|quote|kundenstimmen|depoimento|testimonio|temoignage|feedback|recensioni/i;

export function loadDom(html: string): Dom {
  return cheerio.load(html);
}

export function pathOf(url: string): string {
  try {
    const u = new URL(url);
    return u.pathname === "/" ? "home page" : decodeURI(u.pathname);
  } catch {
    return url;
  }
}

/** Hidden with an attribute or inline style. External CSS is not evaluated. */
export function isHidden($: Dom, el: Element): boolean {
  let cur: Element | null = el;
  while (cur && cur.type === "tag") {
    const a = cur.attribs ?? {};
    if ("hidden" in a || a["aria-hidden"] === "true" || /display\s*:\s*none|visibility\s*:\s*hidden/i.test(a.style ?? "")) return true;
    cur = cur.parent as Element | null;
  }
  return false;
}

export function textBlocks($: Dom, url: string): TextBlock[] {
  const page = pathOf(url);
  const out: TextBlock[] = [];
  let heading = "";
  let buffer = "";
  let ctx: { kind: TextBlock["kind"]; quoted: boolean } = { kind: "body", quoted: false };

  const flush = () => {
    const text = clean(buffer);
    buffer = "";
    if (!text) return;
    const where = heading && ctx.kind !== "heading" ? `${page}, under “${clip(heading, 70)}”` : page;
    out.push({ text, where, kind: ctx.kind, ...(ctx.quoted ? { quoted: true } : {}) });
    if (ctx.kind === "heading") heading = text;
  };

  const walk = (node: AnyNode, kind: TextBlock["kind"], quoted: boolean) => {
    if (node.type === "text") {
      buffer += node.data;
      return;
    }
    if (node.type !== "tag" && node.type !== "root") return;
    const el = node as Element;
    const name = el.name;
    const a = el.attribs ?? {};
    if (SKIP.has(name)) return;
    if ("hidden" in a || a["aria-hidden"] === "true" || /display\s*:\s*none/i.test(a.style ?? "")) return;

    let k = kind;
    if (/^h[1-6]$/.test(name)) k = "heading";
    else if (name === "button" || (name === "a" && kind !== "heading" && /\b(btn|button|cta)\b/i.test(a.class ?? ""))) k = "action";
    else if (name === "label" || name === "legend" || name === "option") k = "label";
    const q = quoted || name === "blockquote" || name === "q" || (name !== "body" && name !== "html" && QUOTE_HINT.test(`${a.class ?? ""} ${a.id ?? ""}`));

    const isBlock = BLOCK.has(name) || k !== kind;
    if (isBlock) {
      flush();
      ctx = { kind: k, quoted: q };
    }
    for (const child of el.children ?? []) walk(child, k, q);
    if (isBlock) {
      flush();
      ctx = { kind, quoted };
    }
  };

  const body = $("body").get(0);
  if (body) walk(body, "body", false);
  flush();
  return out;
}

/** The name a screen reader would announce for a link or button. */
export function accessibleName($: Dom, el: Element): string {
  const $el = $(el);
  const labelled = $el.attr("aria-labelledby");
  if (labelled) {
    const t = clean(labelled.split(/\s+/).map((id) => $(`[id="${id.replace(/["\\]/g, "")}"]`).first().text()).join(" "));
    if (t) return t;
  }
  const own = clean($el.attr("aria-label") ?? "");
  if (own) return own;
  const copy = $el.clone();
  copy.find("script,style,template").remove();
  const parts = [copy.text()];
  copy.find("img[alt], [aria-label], svg title, input[value]").each((_, n) => {
    const x = $(n);
    parts.push(x.attr("alt") ?? x.attr("aria-label") ?? x.attr("value") ?? x.text());
  });
  return clean(parts.join(" ")) || clean($el.attr("title") ?? "") || ($el.is("input") ? clean($el.attr("value") ?? "") : "");
}
