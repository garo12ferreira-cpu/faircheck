"use client";

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

export type Tab = { key: string; label: string; content: ReactNode };

/**
 * Every panel stays in the page, hidden when it is not selected, so half-filled
 * forms keep their contents. Pass `value` and `onChange` to control it from outside.
 */
export function Tabs({ label, tabs, value, onChange, panelClass = "pt-6" }: { label: string; tabs: Tab[]; value?: string; onChange?: (key: string) => void; panelClass?: string }) {
  const id = useId();
  const [own, setOwn] = useState(tabs[0].key);
  const buttons = useRef<Record<string, HTMLButtonElement | null>>({});
  const active = value ?? own;
  const select = (key: string) => {
    setOwn(key);
    onChange?.(key);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const i = tabs.findIndex((t) => t.key === active);
    const to = { ArrowRight: (i + 1) % tabs.length, ArrowLeft: (i - 1 + tabs.length) % tabs.length, Home: 0, End: tabs.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    select(tabs[to].key);
    buttons.current[tabs[to].key]?.focus();
  };

  return (
    <div>
      <div className="tabs" role="tablist" aria-label={label} onKeyDown={onKeyDown}>
        {tabs.map((t) => (
          <button key={t.key} ref={(el) => { buttons.current[t.key] = el; }} type="button" role="tab" id={`${id}-${t.key}-tab`} aria-controls={`${id}-${t.key}`} aria-selected={active === t.key} tabIndex={active === t.key ? 0 : -1} onClick={() => select(t.key)}>{t.label}</button>
        ))}
      </div>
      {tabs.map((t) => (
        <div key={t.key} role="tabpanel" id={`${id}-${t.key}`} aria-labelledby={`${id}-${t.key}-tab`} hidden={active !== t.key} className={panelClass}>{t.content}</div>
      ))}
    </div>
  );
}
