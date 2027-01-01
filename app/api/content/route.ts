import { auth } from "@clerk/nextjs/server";

import { parseContent } from "@/lib/site/content";
import { isOwner, saveContent } from "@/lib/site/store";

export async function PUT(req: Request) {
  const { userId } = await auth();
  if (!userId || !(await isOwner())) return Response.json({ error: "Only the owner can edit the website." }, { status: 403 });
  const parsed = parseContent(await req.json().catch(() => null));
  if (!parsed.ok) return Response.json({ error: parsed.error }, { status: 400 });
  if (!(await saveContent(parsed.value, userId))) return Response.json({ error: "Your changes could not be saved. Please try again." }, { status: 500 });
  return Response.json({ ok: true });
}
