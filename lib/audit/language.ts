// Small language detector. Wording rules are written per language, so running
// English rules on a Portuguese site would produce nonsense findings.

const L = "[\\w\\u00C0-\\u024F]";
const EDGE = `(?:(?<=${L})(?!${L})|(?<!${L})(?=${L}))`;

/**
 * JavaScript's \b treats accented letters as gaps between words, so /\bcialis\b/
 * matches inside "spécialisées". This swaps in an edge that knows those letters.
 */
export const wholeWords = (re: RegExp) => new RegExp(re.source.replaceAll("\\b", EDGE), re.flags);

const STOPWORDS: Record<string, string[]> = {
  en: "the and of to in is you for with that on are your we our this from be have it as or by".split(" "),
  es: "de la que el en y los del las por con para una su es al lo como más pero sus nuestro nuestra".split(" "),
  pt: "de que não do da em um para com uma os no se na por mais as dos como mas ao das nossa nosso você são".split(" "),
  fr: "de la le et les des en un du une que est pour qui dans par sur au avec plus nous vous votre nos notre".split(" "),
  de: "der die und in den von zu das mit sich des auf für ist im dem nicht ein eine als auch wir sie ihre unsere".split(" "),
  it: "di che la il un per non una in con del da della sono le dei nel alla più anche nostro nostra gli".split(" "),
  nl: "de het een en van in is dat op te voor met zijn niet aan er om ook als bij wij onze uw je".split(" "),
  sv: "och att det som en på är av för med den till inte om ett han men var från vi oss vår våra".split(" "),
  da: "og at det som en på er af for med den til ikke om et vi os vores han men var fra du dig kan".split(" "),
  pl: "i w na z do że się nie jest to o jak dla po od przez oraz są nasze nas naszych".split(" "),
  tr: "ve bir bu için ile da de çok daha olarak olan gibi en ne her kadar sonra biz".split(" "),
  cs: "a v na se je že s z do o k pro jsme jsou nebo které který jako od při naše vám vás také by".split(" "),
  sk: "a v na sa je že s z do o k pre sme sú alebo ktoré ktorý ako od pri naše vám vás tiež by".split(" "),
  ro: "și de la în cu pe a din pentru care este sunt sau nu mai prin ce al ale va noastre noastră".split(" "),
  hu: "a az és hogy nem is egy van ez meg de csak vagy mint már kell majd minden ha el".split(" "),
  fi: "ja on ei se että oli hän ovat tai myös kun sekä voi mutta niin kuin joka meillä sinun".split(" "),
  hr: "i za se da su od kao koji koje ili iz po što smo vam naše".split(" "),
  id: "yang dan di untuk dengan dari ini kami anda adalah dalam pada akan atau tidak juga".split(" "),
};

const SCRIPTS: [string, RegExp][] = [
  ["ja", /[\u3040-\u30ff]/g],
  ["ko", /[\uac00-\ud7af]/g],
  ["zh", /[\u4e00-\u9fff]/g],
  ["ru", /[\u0400-\u04ff]/g],
  ["ar", /[\u0600-\u06ff]/g],
  ["he", /[\u0590-\u05ff]/g],
  ["el", /[\u0370-\u03ff]/g],
  ["th", /[\u0e00-\u0e7f]/g],
  ["hi", /[\u0900-\u097f]/g],
];

export const LANGUAGE_NAMES: Record<string, string> = {
  en: "English", es: "Spanish", pt: "Portuguese", fr: "French", de: "German", it: "Italian", nl: "Dutch", sv: "Swedish",
  da: "Danish or Norwegian", pl: "Polish", tr: "Turkish", id: "Indonesian or Malay", ja: "Japanese", ko: "Korean", zh: "Chinese",
  ru: "a Cyrillic-script language", ar: "an Arabic-script language", he: "Hebrew", el: "Greek", cs: "Czech", sk: "Slovak", ro: "Romanian", hu: "Hungarian", fi: "Finnish", hr: "Croatian, Serbian or Bosnian", th: "Thai", hi: "Hindi",
  und: "not identified",
};

export function detectLanguage(text: string): string {
  const sample = text.slice(0, 20_000);
  const letters = (sample.match(/\p{L}/gu) ?? []).length;
  if (letters < 20) return "und";
  for (const [code, re] of SCRIPTS) {
    // Japanese mixes kana with Chinese characters, so a small share of kana is decisive.
    if ((sample.match(re) ?? []).length / letters > (code === "ja" ? 0.08 : 0.3)) return code;
  }
  const words = sample.toLowerCase().match(/\p{L}+/gu) ?? [];
  let best = "und";
  let bestScore = 0;
  let distinct = 0;
  for (const [code, list] of Object.entries(STOPWORDS)) {
    const set = new Set(list);
    const found = words.filter((w) => set.has(w));
    const score = found.length / words.length;
    if (score > bestScore) [best, bestScore, distinct] = [code, score, new Set(found).size];
  }
  // Short text can match by accident: "men" and "to" are also Swedish and Polish words.
  return bestScore >= 0.06 && distinct >= 3 ? best : "und";
}
