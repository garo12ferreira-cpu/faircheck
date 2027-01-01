// Reads the text out of uploaded sales files. Runs in the browser, so the file
// itself never leaves the user's computer. Only its text is sent for the audit.

export const ACCEPTED = ".pdf,.docx,.pptx,.txt,.md,.html,.htm,.eml,.csv";
const MAX_FILE = 40 * 1024 * 1024;

const decodeXml = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&amp;/g, "&");

function xmlParagraphs(xml: string, p: string, t: string): string {
  return (xml.match(new RegExp(`<${p}[ >][\\s\\S]*?</${p}>`, "g")) ?? [])
    .map((para) => decodeXml([...para.matchAll(new RegExp(`<${t}(?: [^>]*)?>([^<]*)</${t}>|<(?:w:tab|w:br|a:br)\\b[^>]*/>`, "g"))].map((m) => m[1] ?? " ").join("")).trim())
    .filter(Boolean).join("\n");
}

export async function extractOffice(bytes: Uint8Array, kind: "docx" | "pptx"): Promise<string> {
  const { unzipSync, strFromU8 } = await import("fflate");
  const files = unzipSync(bytes, { filter: (f) => (kind === "docx" ? f.name === "word/document.xml" : /^ppt\/slides\/slide\d+\.xml$/.test(f.name)) && f.originalSize < 50_000_000 });
  if (kind === "docx") return files["word/document.xml"] ? xmlParagraphs(strFromU8(files["word/document.xml"]), "w:p", "w:t") : "";
  const num = (n: string) => +n.match(/(\d+)\.xml$/)![1];
  return Object.keys(files).sort((a, b) => num(a) - num(b)).map((n) => `[Slide ${num(n)}]\n${xmlParagraphs(strFromU8(files[n]), "a:p", "a:t")}`).join("\n");
}

export async function extractPdf(bytes: Uint8Array): Promise<string> {
  const { extractText, getDocumentProxy } = await import("unpdf");
  const { text } = await extractText(await getDocumentProxy(bytes), { mergePages: false });
  return text.map((t, i) => `[Page ${i + 1}]\n${t}`).join("\n");
}

export async function extractFile(file: File): Promise<string> {
  if (file.size > MAX_FILE) throw new Error(`${file.name} is over 40 MB. Export a smaller copy and try again.`);
  const ext = file.name.toLowerCase().match(/\.(\w+)$/)?.[1] ?? "";
  if (ext === "doc" || ext === "ppt") throw new Error(`${file.name} is in an old Office format. Save it as .${ext}x and try again.`);
  let text: string;
  try {
    if (ext === "pdf") text = await extractPdf(new Uint8Array(await file.arrayBuffer()));
    else if (ext === "docx" || ext === "pptx") text = await extractOffice(new Uint8Array(await file.arrayBuffer()), ext);
    else {
      text = await file.text();
      if (text.slice(0, 2000).includes("\u0000")) throw new Error("binary");
      if (ext === "html" || ext === "htm") text = new DOMParser().parseFromString(text.replace(/<(br|\/p|\/div|\/li|\/h\d|\/tr)\b[^>]*>/gi, "\n$&"), "text/html").body.textContent ?? "";
    }
  } catch {
    throw new Error(`${file.name} could not be read. Paste its text instead.`);
  }
  const words = text.replace(/^\[(?:Slide|Page) \d+\]$/gm, "").trim().split(/\s+/).filter(Boolean).length;
  if (words < 10) throw new Error(`${file.name} contains almost no readable text. It may be a scan or made of pictures. Paste its text instead.`);
  return text;
}
