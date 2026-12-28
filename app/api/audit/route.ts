import { auth, currentUser } from "@clerk/nextjs/server";

import { aiReview } from "@/lib/audit/ai-review";
import { fetchSite, SiteError } from "@/lib/audit/fetch-site";
import { runAudit, type SiteInput } from "@/lib/audit";
import { parseRequest } from "@/lib/audit/request";
import { AUDITS_TABLE, supabaseAdmin } from "@/lib/supabase";

export const maxDuration = 180;

export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Please sign in to run an audit." }, { status: 401 });

  const parsed = parseRequest(await req.json().catch(() => null));
  if (!parsed.ok) return Response.json({ error: parsed.error }, { status: 400 });
  const { company, sector, url, ads, sales } = parsed.value;

  try {
    let site: SiteInput | undefined;
    let siteProblem = "";
    if (url) {
      try {
        site = await fetchSite(url);
      } catch (e) {
        siteProblem = e instanceof SiteError ? e.message : "The website could not be reached.";
        if (!ads.length && !sales.length) return Response.json({ error: siteProblem }, { status: 422 });
      }
    }

    const run = runAudit({ company, sector, site, ads, sales });
    if (siteProblem) run.report.limitations.unshift(`${url}: ${siteProblem} The website was not assessed.`);
    const report = await aiReview(run);

    let saved = false;
    const db = supabaseAdmin();
    if (db) {
      const user = await currentUser().catch(() => null);
      const { error } = await db.from(AUDITS_TABLE).insert({
        user_id: userId,
        user_email: user?.primaryEmailAddress?.emailAddress ?? null,
        input_text: `${company}: ${report.assets.map((a) => a.name).join(", ")}`.slice(0, 500),
        result: JSON.stringify(report),
        bias_score: report.score === null ? "Not scored" : String(report.score),
      });
      if (error) console.error("Supabase insert failed:", error.message);
      else saved = true;
    }
    return Response.json({ report, saved });
  } catch (err) {
    console.error("Audit failed:", err);
    return Response.json({ error: "Something went wrong during the audit. Please try again." }, { status: 500 });
  }
}
