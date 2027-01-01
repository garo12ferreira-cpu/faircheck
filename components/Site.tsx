import Link from "next/link";
import { Show, SignInButton, SignUpButton, UserButton } from "@clerk/nextjs";

import { Logo } from "@/components/Logo";
import { NavTabs } from "@/components/NavTabs";
import type { Row } from "@/lib/site/content";
import { getContent, isOwner } from "@/lib/site/store";

export function Start({ label }: { label: string }) {
  return (
    <>
      <Show when="signed-out"><SignUpButton mode="modal"><button type="button" className="btn btn-primary">{label}</button></SignUpButton></Show>
      <Show when="signed-in"><Link href="/dashboard" className="btn btn-primary">{label}</Link></Show>
    </>
  );
}

/** Header and footer shared by every public page. */
export async function Site({ children }: { children: React.ReactNode }) {
  const [{ footer }, owner] = await Promise.all([getContent(), isOwner()]);
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b" style={{ borderColor: "var(--rule)" }}>
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-8 px-6">
          <div className="py-4"><Logo /></div>
          <div className="order-last w-full lg:order-none lg:w-auto lg:flex-1"><NavTabs /></div>
          <div className="flex items-center gap-2 py-3">
            <Show when="signed-out"><SignInButton mode="modal"><button type="button" className="btn btn-secondary btn-sm">Sign in</button></SignInButton></Show>
            {owner && <Link href="/edit" className="btn btn-secondary btn-sm">Edit website</Link>}
            <Show when="signed-in"><Link href="/dashboard" className="btn btn-primary btn-sm">Dashboard</Link><UserButton /></Show>
          </div>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t" style={{ borderColor: "var(--rule)" }}>
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-6 py-8 t-small muted sm:flex-row sm:justify-between">
          <p>{footer.left}</p><p>{footer.right}</p>
        </div>
      </footer>
    </div>
  );
}

export function InfoPage({ title, lead, children }: { title: string; lead: string; children: React.ReactNode }) {
  return (
    <Site>
      <div className="mx-auto max-w-6xl px-6 pb-20 pt-14">
        <h1 className="t-display max-w-3xl">{title}</h1>
        <p className="t-lead mt-6 max-w-[62ch] whitespace-pre-line">{lead}</p>
        {children}
      </div>
    </Site>
  );
}

/** Heading on the left, explanation on the right, one row each. */
export function Rows({ items, numbered }: { items: Row[]; numbered?: boolean }) {
  const List = numbered ? "ol" : "ul";
  return (
    <List className="mt-12">
      {items.map((r, i) => (
        <li key={i} className="grid gap-2 border-t py-7 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] md:gap-12" style={{ borderColor: "var(--rule)" }}>
          <h2 className="t-h3">{numbered ? `${i + 1}. ` : ""}{r.title}</h2><p className="max-w-[62ch] soft whitespace-pre-line">{r.body}</p>
        </li>
      ))}
    </List>
  );
}
