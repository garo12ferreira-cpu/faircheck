import assert from "node:assert/strict";
import http from "node:http";
import { after, before, describe, test } from "node:test";
import { strToU8, zipSync } from "fflate";

import { applyReview } from "../lib/audit/ai-review";
import { AUTHORITIES } from "../lib/audit/authorities";
import { extractOffice } from "../lib/audit/extract";
import { decodeHtml, fetchSite, isPublicAddress, normalizeUrl, SiteError } from "../lib/audit/fetch-site";
import { runAudit } from "../lib/audit";
import { reportBody, reportDocument, reportMarkdown } from "../lib/audit/report-html";
import { parseRequest } from "../lib/audit/request";
import { SAMPLE_INPUT, sampleReport } from "../lib/audit/sample";
import { CASES } from "./cases";
import { problems } from "./check";

describe("labelled cases", () => {
  for (const c of CASES) test(c.id, () => assert.deepEqual(problems(c, runAudit(c.input).report), []));
});

describe("report", () => {
  test("same input, same report", () => assert.deepEqual(sampleReport(), sampleReport()));

  test("every finding has evidence, a location, a fix and known citations", () => {
    for (const c of CASES) for (const f of runAudit(c.input).report.findings) {
      assert.ok(f.evidence.length && f.evidence.every((e) => e.quote && e.where), `${c.id} ${f.ruleId}`);
      assert.ok(f.impact && f.fix && f.occurrences >= f.evidence.length, `${c.id} ${f.ruleId}`);
      for (const a of f.authorities) assert.ok(AUTHORITIES[a], a);
    }
  });

  test("text from a website cannot inject markup", () => {
    const evil = `<img src=x onerror=alert(1)>`;
    const r = runAudit({ company: evil, ads: [{ name: evil, platform: "Other", text: `Real men only &lt;script&gt; ${evil} hurry, limited time offer` }] }).report;
    for (const html of [reportBody(r), reportDocument(r)]) assert.ok(!html.includes("<img src=x"));
    assert.ok(reportMarkdown(r).length > 100);
  });
});

describe("AI review", () => {
  const add = { asset: "First email to landlords", dimension: "Trust and credibility" as const, severity: "medium" as const, title: "Vague", quote: "We would love to tell you about our history and our values.", impact: "x", fix: "y", example: "z", effort: "Under an hour" as const };

  test("keeps real quotations and rejects invented ones", () => {
    const r = applyReview(runAudit(SAMPLE_INPUT), { summary: "S", reviews: [], findings: [add, { ...add, quote: "We are the worst company in Leeds." }] });
    assert.equal(r.findings.filter((f) => f.source === "ai").length, 1);
    assert.equal(r.summary, "S");
  });

  test("can set aside a wording finding but not a measured one", () => {
    const run = runAudit(SAMPLE_INPUT);
    const wording = run.report.findings.find((f) => f.ruleId === "claim-superlative")!;
    const measured = run.report.findings.find((f) => f.ruleId === "a11y-alt")!;
    const r = applyReview(run, { summary: "", findings: [], reviews: [wording, measured].map((f) => ({ id: f.id, harmless: true, note: "fine" })) });
    assert.ok(!r.findings.some((f) => f.ruleId === "claim-superlative"));
    assert.ok(r.findings.some((f) => f.ruleId === "a11y-alt"));
    assert.equal(r.dismissed.length, 1);
    assert.ok(r.summary.length > 20);
  });
});

describe("fetching", () => {
  test("private and internal addresses are refused", () => {
    for (const ip of ["127.0.0.1", "10.1.2.3", "169.254.169.254", "172.20.0.1", "192.168.1.1", "100.64.0.1", "0.0.0.0", "::1", "fd00::1", "fe80::1", "::ffff:127.0.0.1", "64:ff9b::7f00:1", "2002:7f00:1::"]) assert.equal(isPublicAddress(ip), false, ip);
    for (const ip of ["93.184.216.34", "2606:4700::1111"]) assert.equal(isPublicAddress(ip), true, ip);
    for (const u of ["localhost", "http://127.0.0.1", "http://2130706433", "http://[::1]/", "file:///etc/passwd", "http://a:b@example.com", "example.com:8080", "db.internal", "not a url"]) assert.throws(() => normalizeUrl(u), SiteError, u);
    assert.equal(normalizeUrl(" example.com/shop#top ").href, "https://example.com/shop");
  });

  test("a public name that resolves to this machine is refused", async () => {
    await assert.rejects(fetchSite("http://localhost.localdomain/"));
  });

  let server: http.Server;
  let base = "";
  before(async () => {
    server = http.createServer((q, s) => {
      const html = (b: string, code = 200, type = "text/html; charset=utf-8") => { s.writeHead(code, { "content-type": type }); s.end(b); };
      if (q.url === "/") return void (s.writeHead(302, { location: "/home" }), s.end());
      if (q.url === "/home") return html(`<title>Shop</title><nav><a href="/contact">Contact</a><a href="/prices">Prices</a><a href="/file.pdf">PDF</a><a href="https://other.example/">Other</a></nav>`);
      if (q.url === "/contact") return html("<h1>Contact</h1>");
      if (q.url === "/loop") return void (s.writeHead(302, { location: "/loop" }), s.end());
      if (q.url === "/big") return html("x".repeat(5_000_000));
      if (q.url === "/pdf") return html("%PDF", 200, "application/pdf");
      html("missing", 404);
    });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  });
  after(() => server.close());

  test("follows redirects, reads key pages and records dead links", async () => {
    const s = await fetchSite(`${base}/`, { allowPrivate: true });
    assert.deepEqual(s.pages.map((p) => new URL(p.url).pathname), ["/home", "/contact"]);
    assert.deepEqual(s.brokenLinks!.map((b) => [new URL(b.url).pathname, b.status]), [["/prices", 404]]);
  });
  test("stops at redirect loops, huge pages and files", async () => {
    await assert.rejects(fetchSite(`${base}/loop`, { allowPrivate: true }), /redirect/);
    await assert.rejects(fetchSite(`${base}/pdf`, { allowPrivate: true }), /file/);
    assert.ok((await fetchSite(`${base}/big`, { allowPrivate: true })).pages[0].html.length < 3_200_000);
  });
  test("old character sets are decoded", () => {
    assert.equal(decodeHtml(Buffer.from([0x63, 0x61, 0x66, 0xe9]), "text/html; charset=iso-8859-1"), "café");
    assert.equal(decodeHtml(Buffer.from([0x82, 0xa0]), "text/html; charset=Shift_JIS"), "あ");
  });
});

describe("input", () => {
  test("Word and PowerPoint text is extracted in order", async () => {
    const slide = (t: string) => strToU8(`<p:sld><a:p><a:r><a:t>${t}</a:t></a:r><a:r><a:t xml:space="preserve"> &amp; more</a:t></a:r></a:p></p:sld>`);
    assert.equal(await extractOffice(zipSync({ "ppt/slides/slide10.xml": slide("Ten"), "ppt/slides/slide2.xml": slide("Two") }), "pptx"), "[Slide 2]\nTwo & more\n[Slide 10]\nTen & more");
    assert.equal(await extractOffice(zipSync({ "word/document.xml": strToU8('<w:p w:a="1"><w:r><w:t>One</w:t></w:r></w:p><w:p><w:pPr/><w:r><w:t>Two</w:t></w:r></w:p>') }), "docx"), "One\nTwo");
  });

  test("bad requests are explained", () => {
    for (const b of [null, [], {}, { company: "A" }, { company: "A", ads: [{ text: "  " }] }, { company: "A", ads: [{ text: "x".repeat(9000) }] }]) assert.equal(parseRequest(b).ok, false);
    const r = parseRequest({ company: " A ", sector: "Nope", ads: [{ name: "X", text: "a" }, { name: "X", text: "b" }] });
    assert.ok(r.ok && r.value.sector === "General" && r.value.ads[1].name === "X (2)");
  });
});
