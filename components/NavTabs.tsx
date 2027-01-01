"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const PAGES = [
  ["/", "Home"],
  ["/about", "About us"],
  ["/objective", "Our objective"],
  ["/how-it-works", "How it works"],
  ["/sample", "Sample report"],
];

export function NavTabs() {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="nav-tabs">
      {PAGES.map(([href, label]) => <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>{label}</Link>)}
    </nav>
  );
}
