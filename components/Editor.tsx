"use client";

import { useEffect, useState } from "react";

import { Tabs } from "@/components/Tabs";
import { DEFAULTS, FIELD_LABELS, MAX_ROWS, PAGE_LABELS, type PageKey, type Row, type SiteContent } from "@/lib/site/content";

const LINKS: Partial<Record<PageKey, string>> = { home: "/", about: "/about", objective: "/objective", how: "/how-it-works" };

function RowsEditor({ label, rows, onChange }: { label: string; rows: Row[]; onChange: (rows: Row[]) => void }) {
  const set = (i: number, patch: Partial<Row>) => onChange(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const move = (i: number, by: number) => {
    const next = [...rows];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    onChange(next);
  };
  return (
    <fieldset>
      <legend className="lbl">{label}</legend>
      {rows.map((r, i) => (
        <div key={i} className="panel mb-4 grid gap-3 p-4">
          <label><span className="lbl">Heading {i + 1}</span><input className="field" value={r.title} onChange={(e) => set(i, { title: e.target.value })} /></label>
          <label><span className="lbl">Text {i + 1}</span><textarea className="field" rows={3} value={r.body} onChange={(e) => set(i, { body: e.target.value })} /></label>
          <div className="flex flex-wrap gap-1">
            <button type="button" className="btn btn-quiet btn-sm" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${r.title || "entry"} up`}>Move up</button>
            <button type="button" className="btn btn-quiet btn-sm" disabled={i === rows.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${r.title || "entry"} down`}>Move down</button>
            <button type="button" className="btn btn-quiet btn-sm" disabled={rows.length === 1} onClick={() => onChange(rows.filter((_, j) => j !== i))} aria-label={`Remove ${r.title || "entry"}`}>Remove</button>
          </div>
        </div>
      ))}
      {rows.length < MAX_ROWS && <button type="button" className="btn btn-secondary btn-sm" onClick={() => onChange([...rows, { title: "", body: "" }])}>Add a section</button>}
    </fieldset>
  );
}

export function Editor({ initial }: { initial: SiteContent }) {
  const [content, setContent] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [state, setState] = useState<"idle" | "saving" | "saved">("idle");
  const [error, setError] = useState<string | null>(null);
  const dirty = JSON.stringify(content) !== JSON.stringify(saved);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const change = (page: PageKey, key: string, value: string | Row[]) => {
    setState("idle");
    setError(null);
    setContent((c) => ({ ...c, [page]: { ...c[page], [key]: value } }));
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const sent = content;
    setState("saving");
    setError(null);
    try {
      const res = await fetch("/api/content", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(sent) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Your changes could not be saved. Please try again.");
      setSaved(sent);
      setState("saved");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Your changes could not be saved.");
      setState("idle");
    }
  };

  const pages = Object.keys(DEFAULTS) as PageKey[];
  return (
    <form onSubmit={save}>
      <Tabs label="Page to edit" tabs={pages.map((page) => ({
        key: page, label: PAGE_LABELS[page],
        content: (
          <div className="grid gap-6">
            {Object.entries(content[page]).map(([key, value]) => typeof value === "string"
              ? <label key={key} className="block"><span className="lbl">{FIELD_LABELS[key]}</span>{/title|left|right/i.test(key)
                  ? <input className="field" value={value} onChange={(e) => change(page, key, e.target.value)} />
                  : <textarea className="field" rows={4} value={value} onChange={(e) => change(page, key, e.target.value)} />}</label>
              : <RowsEditor key={key} label={FIELD_LABELS[key]} rows={value} onChange={(rows) => change(page, key, rows)} />)}
            <div className="flex flex-wrap gap-2">
              {LINKS[page] && <a href={LINKS[page]} target="_blank" rel="noreferrer" className="btn btn-quiet btn-sm">View this page</a>}
              <button type="button" className="btn btn-quiet btn-sm" onClick={() => { setState("idle"); setContent((c) => ({ ...c, [page]: DEFAULTS[page] })); }}>Put back the original wording</button>
            </div>
          </div>
        ),
      }))} />
      <div className="sticky bottom-0 mt-8 flex flex-wrap items-center gap-4 border-t py-4" style={{ borderColor: "var(--rule-strong)", background: "var(--paper)" }}>
        <button type="submit" className="btn btn-primary" disabled={!dirty || state === "saving"}>{state === "saving" ? "Saving…" : "Save changes"}</button>
        {error ? <p role="alert" style={{ color: "var(--high)" }}>{error}</p> : <p className="t-small muted" aria-live="polite">{state === "saved" && !dirty ? "Saved. The website now shows your new text." : dirty ? "You have unsaved changes." : ""}</p>}
      </div>
    </form>
  );
}
