"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { UserButton, useUser } from "@clerk/nextjs";

import { Logo } from "@/components/Logo";
import { Report } from "@/components/Report";
import { Tabs } from "@/components/Tabs";
import { ACCEPTED, extractFile } from "@/lib/audit/extract";
import { AD_PLATFORMS, SALES_KINDS, SECTORS, type AdPlatform, type AuditReport, type SalesKind, type Sector } from "@/lib/audit/types";

type Audit = { id: string; input_text: string; result: string; bias_score: string; created_at: string };
type Ad = { id: number; name: string; platform: AdPlatform; text: string; targeting: string };
type Doc = { id: number; name: string; kind: SalesKind; text: string };

function parseStored(a: Audit): AuditReport | null {
  try {
    const r = JSON.parse(a.result);
    return r?.version === 3 ? (r as AuditReport) : null;
  } catch {
    return null;
  }
}

/** Reports from the earlier versions of FairCheck are JSON or plain text. */
function oldSummary(a: Audit): string {
  try {
    const r = JSON.parse(a.result);
    const list = Array.isArray(r?.findings) ? r.findings.map((f: { title?: string; suggestion?: string }) => `• ${f.title ?? ""}\n  ${f.suggestion ?? ""}`).join("\n") : "";
    return `${r?.summary ?? ""}\n\n${list}`.trim() || a.result;
  } catch {
    return a.result;
  }
}

function guessKind(name: string): SalesKind {
  if (/\.pptx$/i.test(name) || /deck|pitch/i.test(name)) return "Pitch deck";
  if (/proposal|quote|offer/i.test(name)) return "Proposal";
  if (/brochure|flyer|leaflet|catalog/i.test(name)) return "Brochure";
  if (/script|call/i.test(name)) return "Call script";
  if (/\.eml$/i.test(name) || /email/i.test(name)) return "Sales email";
  return "Other";
}

export default function Dashboard() {
  const { user } = useUser();
  const [tab, setTab] = useState<"new" | "history">("new");
  const [company, setCompany] = useState("");
  const [sector, setSector] = useState<Sector>("General");
  const [url, setUrl] = useState("");
  const [ads, setAds] = useState<Ad[]>([]);
  const [docs, setDocs] = useState<Doc[]>([]);
  const nextId = useRef(1);

  const [running, setRunning] = useState(false);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<AuditReport | null>(null);
  const [saved, setSaved] = useState(true);

  const [audits, setAudits] = useState<Audit[]>([]);
  const [historyState, setHistoryState] = useState<"loading" | "ready" | "off" | "error">("loading");
  const [openId, setOpenId] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLDivElement>(null);

  const loadHistory = useCallback(async () => {
    try {
      const res = await fetch("/api/history");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setAudits(data.audits ?? []);
      setHistoryState(data.configured === false ? "off" : "ready");
    } catch {
      setHistoryState("error");
    }
  }, []);

  const userId = user?.id;
  useEffect(() => {
    if (userId) void loadHistory();
  }, [userId, loadHistory]);

  const addAd = () => setAds((a) => [...a, { id: nextId.current++, name: "", platform: "Facebook / Instagram", text: "", targeting: "" }]);
  const addDoc = (d?: Partial<Doc>) => setDocs((x) => [...x, { id: nextId.current++, name: "", kind: "Sales email", text: "", ...d }]);
  const editAd = (id: number, patch: Partial<Ad>) => setAds((a) => a.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  const editDoc = (id: number, patch: Partial<Doc>) => setDocs((a) => a.map((x) => (x.id === id ? { ...x, ...patch } : x)));

  const readFiles = async (files: File[]) => {
    setError(null);
    setReading(true);
    const problems: string[] = [];
    for (const f of files) {
      try {
        addDoc({ name: f.name, kind: guessKind(f.name), text: await extractFile(f) });
      } catch (e) {
        problems.push(e instanceof Error ? e.message : `${f.name} could not be read.`);
      }
    }
    setReading(false);
    if (problems.length) setError(problems.join(" "));
  };

  const hasMaterial = Boolean(url.trim() || ads.some((a) => a.text.trim()) || docs.some((d) => d.text.trim()));

  const run = async (e: React.FormEvent) => {
    e.preventDefault();
    if (running) return;
    if (!hasMaterial) return setError("Add a website, an advert or a sales document to audit.");
    setRunning(true);
    setError(null);
    setReport(null);
    try {
      const res = await fetch("/api/audit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ company, sector, url, ads, sales: docs }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Something went wrong. Please try again.");
      setReport(data.report);
      setSaved(Boolean(data.saved));
      if (data.saved) void loadHistory();
      requestAnimationFrame(() => results.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setRunning(false);
    }
  };

  const remove = async (id: string) => {
    if ((await fetch(`/api/history?id=${encodeURIComponent(id)}`, { method: "DELETE" })).ok) setAudits((a) => a.filter((x) => x.id !== id));
    else setError("That audit could not be deleted. Please try again.");
  };

  return (
    <div className="min-h-screen">
      <header className="border-b" style={{ borderColor: "var(--rule)" }}>
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Logo />
          <div className="segmented">
            <button type="button" aria-pressed={tab === "new"} onClick={() => setTab("new")}>New audit</button>
            <button type="button" aria-pressed={tab === "history"} onClick={() => setTab("history")}>History{historyState === "ready" ? ` (${audits.length})` : ""}</button>
          </div>
          <UserButton />
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        {tab === "new" && (
          <>
            <h1 className="t-h2">Audit a company</h1>
            <p className="mt-2 soft">Add whatever you have. Fill in one tab or all three. They go into the same report.</p>

            <form onSubmit={run} className="mt-8">
              <div className="grid gap-5 sm:grid-cols-2">
                <label className="block"><span className="lbl">Company name</span>
                  <input className="field" required maxLength={120} value={company} onChange={(e) => setCompany(e.target.value)} autoComplete="organization" /></label>
                <label className="block"><span className="lbl">Sector</span>
                  <select className="field" value={sector} onChange={(e) => setSector(e.target.value as Sector)}>{SECTORS.map((s) => <option key={s}>{s}</option>)}</select>
                  <span className="mt-1 block t-small muted">Jobs, housing and finance have stricter rules on wording.</span></label>
              </div>

              <div className="mt-10">
                <Tabs label="Material to audit" tabs={[
                  { key: "website", label: url.trim() ? "Website (1)" : "Website", content: (
              <section>
                <h2 className="t-h3">Website</h2>
                <label className="mt-3 block"><span className="lbl">Address</span>
                  <input className="field" inputMode="url" placeholder="example.com" value={url} onChange={(e) => setUrl(e.target.value)} autoCapitalize="none" spellCheck={false} /></label>
                <p className="mt-1 t-small muted">FairCheck reads the home page and up to five main pages.</p>
              </section>
                  ) },
                  { key: "ads", label: ads.length ? `Adverts (${ads.length})` : "Adverts", content: (
              <section>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="t-h3">Adverts</h2>
                  {ads.length < 10 && <button type="button" className="btn btn-secondary btn-sm" onClick={addAd}>Add an advert</button>}
                </div>
                {!ads.length && <p className="mt-2 soft">Paste the words of an advert from Google, Instagram, print or anywhere else.</p>}
                {ads.map((a, i) => (
                  <fieldset key={a.id} className="panel mt-4 grid gap-4 p-4 sm:grid-cols-2">
                    <legend className="sr-only">Advert {i + 1}</legend>
                    <label><span className="lbl">Name</span><input className="field" placeholder={`Advert ${i + 1}`} maxLength={120} value={a.name} onChange={(e) => editAd(a.id, { name: e.target.value })} /></label>
                    <label><span className="lbl">Where it runs</span><select className="field" value={a.platform} onChange={(e) => editAd(a.id, { platform: e.target.value as AdPlatform })}>{AD_PLATFORMS.map((p) => <option key={p}>{p}</option>)}</select></label>
                    <label className="sm:col-span-2"><span className="lbl">Text</span><textarea className="field" rows={4} value={a.text} onChange={(e) => editAd(a.id, { text: e.target.value })} placeholder={a.platform === "Google Search" ? "Headline: …\nDescription: …" : ""} /></label>
                    <label className="sm:col-span-2"><span className="lbl">Audience settings (optional)</span><input className="field" placeholder="For example: women, 25 to 40, Lisbon" value={a.targeting} onChange={(e) => editAd(a.id, { targeting: e.target.value })} /></label>
                    <div className="sm:col-span-2"><button type="button" className="btn btn-quiet btn-sm" onClick={() => setAds((x) => x.filter((y) => y.id !== a.id))}>Remove this advert</button></div>
                  </fieldset>
                ))}
              </section>
                  ) },
                  { key: "sales", label: docs.length ? `Sales material (${docs.length})` : "Sales material", content: (
              <section onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void readFiles([...e.dataTransfer.files].slice(0, 10 - docs.length)); }}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="t-h3">Sales material</h2>
                  {docs.length < 10 && (
                    <div className="flex flex-wrap gap-2">
                      <button type="button" className="btn btn-secondary btn-sm" disabled={reading} onClick={() => fileInput.current?.click()}>{reading ? "Reading…" : "Upload files"}</button>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => addDoc()}>Paste text</button>
                    </div>
                  )}
                  <input ref={fileInput} type="file" multiple accept={ACCEPTED} className="hidden" onChange={(e) => { void readFiles([...(e.target.files ?? [])].slice(0, 10 - docs.length)); e.target.value = ""; }} />
                </div>
                {!docs.length && <p className="mt-2 soft">Pitch decks, brochures, proposals, sales emails and call scripts. PDF, Word, PowerPoint or text. Files stay on your computer and only their text is sent.</p>}
                {docs.map((d, i) => (
                  <fieldset key={d.id} className="panel mt-4 grid gap-4 p-4 sm:grid-cols-2">
                    <legend className="sr-only">Sales document {i + 1}</legend>
                    <label><span className="lbl">Name</span><input className="field" placeholder={`Sales document ${i + 1}`} maxLength={120} value={d.name} onChange={(e) => editDoc(d.id, { name: e.target.value })} /></label>
                    <label><span className="lbl">Type</span><select className="field" value={d.kind} onChange={(e) => editDoc(d.id, { kind: e.target.value as SalesKind })}>{SALES_KINDS.map((k) => <option key={k}>{k}</option>)}</select></label>
                    <label className="sm:col-span-2"><span className="lbl">Text</span><textarea className="field" rows={6} value={d.text} onChange={(e) => editDoc(d.id, { text: e.target.value })} /></label>
                    <div className="sm:col-span-2"><button type="button" className="btn btn-quiet btn-sm" onClick={() => setDocs((x) => x.filter((y) => y.id !== d.id))}>Remove this document</button></div>
                  </fieldset>
                ))}
              </section>
                  ) },
                ]} />
              </div>

              {error && <p role="alert" className="mt-8 rounded px-4 py-3" style={{ background: "var(--high-bg)", color: "var(--high)" }}>{error}</p>}
              <div className="mt-8 flex flex-wrap items-center gap-4 border-t pt-6" style={{ borderColor: "var(--rule)" }}>
                <button type="submit" className="btn btn-primary" disabled={running || reading}>{running ? "Auditing…" : "Run the audit"}</button>
                <p className="t-small muted" aria-live="polite">{running ? "Reading the material and writing the report. This can take a minute or two." : "The text is sent to OpenAI for the AI review."}</p>
              </div>
            </form>

            <div ref={results} className="scroll-mt-6">
              {report && <div className="mt-14 border-t pt-10" style={{ borderColor: "var(--rule-strong)" }}>
                {!saved && <p className="mb-6 rounded px-4 py-3" style={{ background: "var(--medium-bg)" }}>This report was not saved to your history. Download it to keep a copy.</p>}
                <Report report={report} />
              </div>}
            </div>
          </>
        )}

        {tab === "history" && (
          <section>
            <h1 className="t-h2">Past audits</h1>
            {error && <p role="alert" className="mt-4 rounded px-4 py-3" style={{ background: "var(--high-bg)", color: "var(--high)" }}>{error}</p>}
            <div className="mt-6">
              {historyState === "loading" && <p className="soft">Loading your audits…</p>}
              {historyState === "error" && <p style={{ color: "var(--high)" }}>Your audits couldn&apos;t be loaded. Refresh the page to try again.</p>}
              {historyState === "off" && <p className="soft">History isn&apos;t set up. Add your Supabase keys to save audits.</p>}
              {historyState === "ready" && !audits.length && <p className="soft">You haven&apos;t run an audit yet.</p>}
              <ul>
                {audits.map((a) => {
                  const r = parseStored(a);
                  const open = openId === a.id;
                  const when = new Date(a.created_at).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
                  return (
                    <li key={a.id} className="border-b" style={{ borderColor: "var(--rule)" }}>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4">
                        <div className="min-w-0 flex-1 basis-60">
                          <p className="truncate font-bold">{r?.company ?? a.input_text?.slice(0, 80) ?? "Older report"}</p>
                          <p className="t-small muted">{r ? `${r.verdict}${r.score === null ? "" : `, ${r.score} out of 100`}. ${r.findings.length} issues. ` : "From an earlier version of FairCheck. "}{when}</p>
                        </div>
                        <button type="button" className="btn btn-secondary btn-sm" aria-expanded={open} onClick={() => setOpenId(open ? null : a.id)}>{open ? "Hide report" : "View report"}</button>
                        <button type="button" className="btn btn-quiet btn-sm" onClick={() => void remove(a.id)}>Delete</button>
                      </div>
                      {open && <div className="pb-10 pt-4">{r ? <Report report={r} /> : <pre className="whitespace-pre-wrap rounded p-4 t-small" style={{ background: "var(--paper-2)" }}>{oldSummary(a)}</pre>}</div>}
                    </li>
                  );
                })}
              </ul>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
