import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Editor } from "@/components/Editor";
import { Site } from "@/components/Site";
import { isOwner, loadContent } from "@/lib/site/store";

export const metadata: Metadata = { title: "Edit website | FairCheck" };

export default async function Edit() {
  if (!(await isOwner())) notFound();
  const content = await loadContent();
  return (
    <Site>
      <div className="mx-auto max-w-4xl px-6 py-12">
        <h1 className="t-h2">Edit website</h1>
        {/* Never open the editor on fallback wording: saving it would replace the real text. */}
        {!content
          ? <p role="alert" className="mt-4">Your saved wording could not be loaded, so editing is paused to protect it. Refresh the page to try again.</p>
          : <><p className="mt-2 mb-8 soft">Change the words on each page, then save. Visitors see the new text straight away.</p><Editor initial={content} /></>}
      </div>
    </Site>
  );
}
