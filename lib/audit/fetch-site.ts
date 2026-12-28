// Downloads a handful of pages from a public website. Server only.
//
// The address comes from a user, so every connection is checked: only ports 80
// and 443, and never a private or internal IP. The check happens inside the DNS
// lookup used for the connection itself, so a name cannot pass the check and then
// resolve somewhere else.

import http from "node:http";
import https from "node:https";
import dns from "node:dns";
import net from "node:net";
import zlib from "node:zlib";
import { loadDom } from "./html";
import type { PageInput, SiteInput } from "./types";

const MAX_BYTES = 3_000_000;
const TIMEOUT = 12_000;
const UA = "Mozilla/5.0 (compatible; FairCheckBot/1.0; website audit requested by a user)";

// Two lists, because Node also tests IPv4 addresses against IPv6 ranges.
const blocked4 = new net.BlockList();
const blocked6 = new net.BlockList();
for (const [a, p] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4]] as const) blocked4.addSubnet(a, p, "ipv4");
// Only global unicast IPv6 (2000::/3) is reachable, minus the ranges that wrap IPv4 or are reserved.
for (const [a, p] of [["::", 3], ["4000::", 2], ["8000::", 1], ["2001::", 32], ["2001:db8::", 32], ["2002::", 16]] as const) blocked6.addSubnet(a, p, "ipv6");

export function isPublicAddress(ip: string): boolean {
  const kind = net.isIP(ip);
  return kind === 4 ? !blocked4.check(ip, "ipv4") : kind === 6 && !blocked6.check(ip, "ipv6");
}

export class SiteError extends Error {}

/** Accepts "example.com" or a full address, and rejects anything that is not a public web address. */
export function normalizeUrl(input: string): URL {
  const raw = input.trim();
  let u: URL;
  try {
    u = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    throw new SiteError("That does not look like a web address. Try something like example.com.");
  }
  if (!/^https?:$/.test(u.protocol)) throw new SiteError("Only http and https addresses can be audited.");
  if (u.username || u.password) throw new SiteError("Remove the user name and password from the address.");
  if (u.port && u.port !== "80" && u.port !== "443") throw new SiteError("Only standard web ports can be audited.");
  const h = u.hostname.replace(/^\[|\]$/g, "");
  if (net.isIP(h) ? !isPublicAddress(h) : !h.includes(".") || /\.(?:local|internal|localhost|lan|home|corp|test|invalid|example)$/i.test(h)) throw new SiteError("That address is not on the public internet.");
  u.hash = "";
  return u;
}

type Options = { /** Tests only: allows a server on this machine. */ allowPrivate?: boolean };

function lookup(allowPrivate: boolean): net.LookupFunction {
  return (hostname, options, cb) => {
    dns.lookup(hostname, { ...options, all: true }, (err, addresses) => {
      if (err) return cb(err, "", 0);
      const list = (addresses as dns.LookupAddress[]).filter((a) => allowPrivate || isPublicAddress(a.address));
      if (!list.length) return cb(new SiteError("That address is not on the public internet."), "", 0);
      if (options.all) (cb as unknown as (e: null, a: dns.LookupAddress[]) => void)(null, list);
      else cb(null, list[0].address, list[0].family);
    });
  };
}

function request(url: URL, opts: Options): Promise<{ status: number; headers: Record<string, string>; body: Buffer }> {
  return new Promise((resolve, reject) => {
    const lib = url.protocol === "https:" ? https : http;
    const req = lib.get(url, {
      lookup: lookup(Boolean(opts.allowPrivate)),
      headers: { "User-Agent": UA, Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5", "Accept-Language": "en;q=0.8,*;q=0.5", "Accept-Encoding": "gzip, deflate, br" },
    }, (res) => {
      const headers: Record<string, string> = {};
      for (const [k, v] of Object.entries(res.headers)) headers[k] = Array.isArray(v) ? v.join(", ") : v ?? "";
      const enc = headers["content-encoding"];
      const decoder = enc === "gzip" || enc === "x-gzip" ? zlib.createGunzip() : enc === "br" ? zlib.createBrotliDecompress() : enc === "deflate" ? zlib.createInflate() : null;
      const chunks: Buffer[] = [];
      let size = 0;
      const done = () => { clearTimeout(timer); resolve({ status: res.statusCode ?? 0, headers, body: Buffer.concat(chunks) }); };
      const stream = decoder ? res.pipe(decoder) : res;
      stream.on("data", (c: Buffer) => {
        size += c.length;
        chunks.push(c);
        if (size > MAX_BYTES) { req.destroy(); done(); }
      });
      stream.on("end", done);
      stream.on("error", (e) => (size > 0 ? done() : reject(e)));
      res.on("error", reject);
    });
    const timer = setTimeout(() => req.destroy(new SiteError("The website took too long to answer.")), TIMEOUT);
    req.on("error", (e) => { clearTimeout(timer); reject(e); });
  });
}

export function decodeHtml(body: Buffer, contentType = ""): string {
  const head = body.subarray(0, 2048).toString("latin1");
  const charset = (contentType.match(/charset=["']?([\w-]+)/i) ?? head.match(/<meta[^>]+charset=["']?([\w-]+)/i))?.[1] ?? "utf-8";
  try {
    return new TextDecoder(charset).decode(body);
  } catch {
    return new TextDecoder("utf-8").decode(body);
  }
}

async function getPage(url: URL, opts: Options): Promise<PageInput> {
  let current = url;
  for (let hop = 0; hop < 6; hop++) {
    const res = await request(current, opts);
    const next = res.headers.location;
    if (res.status >= 300 && res.status < 400 && next) {
      const target = new URL(next, current);
      current = opts.allowPrivate ? target : normalizeUrl(target.href);
      continue;
    }
    const type = res.headers["content-type"] ?? "";
    if (res.status < 400 && type && !/html|xml/i.test(type)) throw new SiteError("That address is a file, not a web page.");
    return { url: current.href, status: res.status, headers: res.headers, html: decodeHtml(res.body, type) };
  }
  throw new SiteError("The website keeps redirecting and never shows a page.");
}

const KEY_PAGE: [RegExp, number][] = [
  [/pric|tarif|preis|precio|pre[cç]o|plans/i, 6], [/contact|kontakt|contato|contacto|contatt/i, 5], [/service|product|leistung|servicio|servi[cç]o|produ|shop|menu/i, 5],
  [/about|über|ueber|sobre|quienes|a-propos|chi-siamo/i, 4], [/career|jobs|karriere|vacan/i, 3], [/book|reserv|quote|enquir/i, 3], [/faq|review|testimonial|case/i, 2],
];

export function pickLinks(home: PageInput, limit: number): string[] {
  const $ = loadDom(home.html);
  const base = new URL(home.url);
  const bare = (h: string) => h.replace(/^www\./, "");
  const scores = new Map<string, number>();
  $("a[href]").each((i, e) => {
    try {
      const u = new URL($(e).attr("href")!, base);
      if (bare(u.hostname) !== bare(base.hostname) || u.port !== base.port || !/^https?:$/.test(u.protocol)) return;
      if (/\.(?:pdf|jpe?g|png|gif|webp|svg|zip|docx?|xlsx?|mp4|ics|xml)$/i.test(u.pathname) || /log-?(?:in|out)|sign-?(?:in|out)|cart|checkout|wp-admin|add-to|unsubscribe/i.test(u.href)) return;
      u.hash = "";
      if (u.pathname === base.pathname && u.search === base.search) return;
      const label = `${$(e).text()} ${u.pathname}`;
      const inMenu = $(e).closest("nav, header, [class*=menu i], [class*=nav i]").length ? 2 : 0;
      const score = KEY_PAGE.reduce((n, [re, w]) => (re.test(label) ? Math.max(n, w) : n), 0) + inMenu - i / 1000;
      if (!scores.has(u.href) || scores.get(u.href)! < score) scores.set(u.href, score);
    } catch { /* not a URL */ }
  });
  return [...scores].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([u]) => u);
}

export async function fetchSite(input: string, opts: Options & { maxPages?: number } = {}): Promise<SiteInput> {
  const start = opts.allowPrivate ? new URL(input) : normalizeUrl(input);
  const typedScheme = /^[a-z]+:\/\//i.test(input.trim());
  let home: PageInput;
  try {
    home = await getPage(start, opts);
  } catch (first) {
    if (first instanceof SiteError && !/too long/.test(first.message)) throw first;
    try {
      if (typedScheme && start.protocol === "http:") throw first;
      home = await getPage(new URL(start.href.replace(/^https:/, "http:")), opts);
    } catch {
      throw first instanceof SiteError ? first : new SiteError(friendly(first));
    }
  }
  const pages = [home];
  const brokenLinks: NonNullable<SiteInput["brokenLinks"]> = [];
  if ((home.status ?? 200) < 400) {
    const seen = new Set([home.url]);
    const results = await Promise.allSettled(pickLinks(home, (opts.maxPages ?? 6) - 1).map(async (u) => ({ u, page: await getPage(new URL(u), opts) })));
    for (const r of results) {
      if (r.status !== "fulfilled") continue;
      const { u, page } = r.value;
      if (page.status === 404 || page.status === 410) brokenLinks.push({ url: u, status: page.status, from: home.url });
      else if ((page.status ?? 200) < 400 && !seen.has(page.url)) {
        seen.add(page.url);
        pages.push(page);
      }
    }
  }
  return { requestedUrl: start.href, pages, brokenLinks };
}

function friendly(e: unknown): string {
  const code = (e as NodeJS.ErrnoException)?.code ?? "";
  if (/ENOTFOUND|EAI_AGAIN/.test(code)) return "No website was found at that address. Check the spelling.";
  if (/CERT|SSL|TLS|UNABLE_TO_VERIFY|SELF_SIGNED/i.test(code)) return "The website’s security certificate is not valid, so browsers warn visitors away. Fix that first, then run the audit again.";
  if (/ECONNREFUSED|ECONNRESET|EHOSTUNREACH|ETIMEDOUT|EPIPE/.test(code)) return "The website refused the connection.";
  return "The website could not be reached.";
}
