// Reads and writes the website wording. Server only.

import { cache } from "react";
import { revalidateTag, unstable_cache } from "next/cache";
import { auth, currentUser } from "@clerk/nextjs/server";

import { supabaseAdmin } from "@/lib/supabase";
import { DEFAULTS, parseContent, type SiteContent } from "./content";

const TABLE = "site_content";

const TAG = "site-content";

/** Every save adds a row, so an earlier version is never lost. The newest one is used. Throws if the database is down. */
async function readContent(): Promise<SiteContent> {
  const db = supabaseAdmin();
  if (!db) throw new Error("the database is not configured");
  const { data, error } = await db.from(TABLE).select("content").order("id", { ascending: false }).limit(1).abortSignal(AbortSignal.timeout(8000));
  if (error) throw new Error(error.message);
  if (!data.length) return DEFAULTS;
  // A field added to the site after the last save is not in the saved copy, so fill it from the defaults.
  const saved = data[0].content as Partial<Record<string, object>>;
  const parsed = parseContent(Object.fromEntries(Object.entries(DEFAULTS).map(([k, v]) => [k, { ...v, ...saved?.[k] }])));
  if (!parsed.ok) throw new Error(parsed.error);
  return parsed.value;
}

/** For the editor: always the newest copy, or null when it cannot be read. */
export async function loadContent(): Promise<SiteContent | null> {
  return readContent().catch((e: Error) => {
    console.error("Website wording could not be loaded:", e.message);
    return null;
  });
}

// The database goes to sleep when nobody uses it. Visitors get a stored copy, so
// pages stay fast and keep the owner's wording while it wakes up.
const cachedContent = unstable_cache(readContent, [TAG], { tags: [TAG], revalidate: 600 });

let failedAt = 0;

/**
 * For visitors. With no stored copy and no database they see the standard wording,
 * and for the next minute nobody else is kept waiting for the database.
 */
export const getContent = cache(async (): Promise<SiteContent> => {
  if (!process.env.OWNER_EMAILS || Date.now() - failedAt < 60_000) return DEFAULTS;
  return cachedContent().catch((e: Error) => {
    failedAt = Date.now();
    console.error("Website wording could not be loaded:", e.message);
    return DEFAULTS;
  });
});

export async function saveContent(content: SiteContent, userId: string): Promise<boolean> {
  const db = supabaseAdmin();
  if (!db) return false;
  const { error } = await db.from(TABLE).insert({ content, saved_by: userId });
  if (error) console.error("Website wording could not be saved:", error.message);
  else {
    failedAt = 0;
    revalidateTag(TAG, { expire: 0 });
  }
  return !error;
}

export function ownerEmail(emails: { address: string; verified: boolean }[], allowed = process.env.OWNER_EMAILS ?? ""): boolean {
  const list = allowed.split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  return emails.some((e) => e.verified && list.includes(e.address.toLowerCase()));
}

/** Only verified sign-in emails count, so nobody gets in by typing the owner's address. */
export const isOwner = cache(async (): Promise<boolean> => {
  if (!process.env.OWNER_EMAILS || !(await auth()).userId) return false;
  const user = await currentUser().catch(() => null);
  return ownerEmail((user?.emailAddresses ?? []).map((e) => ({ address: e.emailAddress, verified: e.verification?.status === "verified" })));
});
