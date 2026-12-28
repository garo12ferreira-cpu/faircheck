// Website checks. They read the HTML the server sent, so anything that depends on
// something being ABSENT only runs when the page has enough content to judge.

import type { Element } from "domhandler";
import { accessibleName, clean, clip, isHidden, loadDom, pathOf, textBlocks, type Dom } from "./html";
import { detectLanguage, wholeWords } from "./language";
import { runCopyRules } from "./copy-rules";
import type { AssetSummary, Evidence, PassedCheck, RawFinding, Sector, SiteInput, TextBlock } from "./types";

type Page = { url: string; path: string; $: Dom; html: string; blocks: TextBlock[]; words: number; status: number };

export type MaterialResult = { asset: AssetSummary; findings: RawFinding[]; passed: PassedCheck[]; limitations: string[]; text: TextBlock[] };

// ── Vocabulary shared by link checks, in the languages small-business sites use most ──
const PRIVACY = wholeWords(/privac|datenschutz|confidential|donn[ée]es personnelles|protecci[oó]n de datos|prote[cç][aã]o de dados|lgpd|gdpr|rgpd|integritet|personvern|privatliv|persondata|tietosuoja|gizlilik|kvkk|prywatno|rodo|soukrom|osobn[ií]ch [uú]daj|adatv[ée]del|confiden[tț]ialit|zasebnost|privatnost|политик|конфиденц|персональн|конфіденц|απορρ|プライバシ|個人情報|隐私|隱私|개인정보|privasi|bảo mật|ความเป็นส่วนตัว|الخصوصية|פרטיות|riservatezza|aviso legal|legal|terms|cookie|impressum|mentions/i);
const PRIVACY_STRICT = wholeWords(/privac|datenschutz|confidential|donn[ée]es personnelles|protecci[oó]n de datos|prote[cç][aã]o de dados|lgpd|gdpr|rgpd|integritet|personvern|privatliv|persondata|tietosuoja|gizlilik|kvkk|prywatno|rodo|soukrom|osobn|adatv[ée]del|confiden[tț]ialit|zasebnost|privatnost|политик|конфиденц|персональн|конфіденц|απορρ|プライバシ|個人情報|隐私|隱私|개인정보|privasi|bảo mật|ความเป็นส่วนตัว|الخصوصية|פרטיות|riservatezza|aviso legal/i);
const CONTACT = wholeWords(/joindre|contac|kontak|contat|kontakt|get in touch|find us|visit us|reach us|anfahrt|standort|impressum|iletişim|iletisim|bize ulaş|yhteys|ota yhteyttä|kapcsolat|elérhet|kapcsolat|связ|контакт|επικοινων|お問い合わせ|お問合せ|アクセス|联系|聯繫|聯絡|문의|연락|오시는|hubungi|liên hệ|ติดต่อ|اتصل|تواصل|צור קשר|sazin|neem contact|stores?\b|locations?\b|nous trouver|dónde estamos|onde estamos|dove siamo|support|help/i);
const ACTION = wholeWords(/\b(buy|shop|order|book|reserve|reservation|get (?:a |your |an )?(?:free )?(?:quote|estimate|started|in touch|demo)|request|enquire|inquire|enquiry|schedule|call (?:us|now|today)?|contact|sign ?up|subscribe|join|register|donate|try|start|download|add to (?:cart|basket|bag)|checkout|apply|hire|learn more|view (?:our )?(?:menu|products|services|work|collection)|see (?:our )?(?:menu|products|services|work)|browse|explore|discover)\b|kaufen|bestellen|buchen|anfrag|termin|jetzt|kontakt|warenkorb|angebot|mehr erfahren|comprar|reserv|pedir|pide|solicit|cotiz|agend|contact|presupuesto|carrito|carrinho|orçamento|encomend|saiba mais|peça|fale|acheter|command|réserv|devis|panier|rendez-vous|découvr|en savoir|acquist|ordin|prenot|preventiv|carrello|scopri|richied|bestel|boek|reserveer|offerte|afspraak|winkel|köp|boka|beställ|bestil|køb|bestill|kjøp|kup|zamów|rezerw|umów|zapytaj|satın|sipariş|teklif|rezervas|randevu|купить|заказ|запис|корзин|αγορ|κράτηση|παραγγελ|予約|購入|注文|お問い合わせ|カート|见积|購買|购买|预约|立即|咨询|구매|예약|주문|신청|문의|pesan|beli|hubungi|mua|đặt|liên hệ|ซื้อ|จอง|สั่ง|اطلب|احجز|اشتر|اتصل|הזמ|קנ|צור קשר/i);

const TRACKERS: [string, RegExp][] = [
  ["Google Analytics or Tag Manager", /googletagmanager\.com\/(?:gtm|gtag)|google-analytics\.com\/(?:analytics|ga)|gtag\(\s*['"]config['"]/i],
  ["Meta (Facebook) Pixel", /connect\.facebook\.net\/[^"']*fbevents|fbq\(\s*['"]init['"]/i],
  ["TikTok Pixel", /analytics\.tiktok\.com/i],
  ["LinkedIn Insight Tag", /snap\.licdn\.com/i],
  ["Hotjar", /static\.hotjar\.com/i],
  ["Microsoft Clarity", /clarity\.ms\/tag/i],
  ["Google Ads", /googleadservices\.com|pagead2\.googlesyndication\.com|googlesyndication/i],
];
const CONSENT = /cookiebot|onetrust|cookieyes|cookie-?law|cookie-?consent|cookie-?notice|cookie-?banner|cookie-?bar|complianz|iubenda|usercentrics|quantcast|trustarc|osano|termly|borlabs|klaro|didomi|axeptio|tarteaucitron|cookiefirst|cookie-?script|moove_gdpr|gdpr-?cookie|gdpr|real-cookie-banner|consentmanager|consent[_-]?mode|['"]consent['"]\s*,\s*['"]default['"]|cookiehub|civiccomputing|cc-window|eu-cookie|shopify-pc__|privacy-banner|wt-cli|cmplz|cookies?[-_ ]?(?:policy|accept|modal|popup|info|message|overlay)/i;
const SOCIAL_HOST = /^(?:www\.|m\.)?(facebook\.com|instagram\.com|twitter\.com|x\.com|linkedin\.com|youtube\.com|pinterest\.com|tiktok\.com)$/i;
const PLACEHOLDER = wholeWords(/lorem ipsum|dolor sit amet|just another wordpress site|your (?:text|content|tagline|company name|business name) (?:goes )?here|this is (?:a |an )?(?:sample|example) (?:page|text)|insert (?:your )?(?:text|image|content) here|add your (?:own )?(?:text|content) here|i['’]m a paragraph\. click here|click here to add your own text|sample product description|\bhello world!|\[(?:your|company|insert)[^\]]{0,30}\]|john@example\.com|info@example\.com|info@yoursite|123-456-7890|\(123\) 456-7890/i);
const NOT_A_SITE = /domain (?:is |may be |name is )?(?:for sale|parked)|buy this domain|this domain (?:has expired|is parked|name has expired)|parked (?:free|domain)|(?:website|site) (?:is )?(?:coming soon|under construction|suspended)|account (?:has been )?suspended|default web page|welcome to nginx|apache2? (?:ubuntu |debian )?default page|index of \/|it works!$|future home of|página de parking|este dominio ha sido registrado|esta es la página de:|dominio (?:est[aá] )?(?:en venta|aparcado|à venda|registrado en)|domain (?:ist|wurde) (?:geparkt|registriert|reserviert)|domain steht zum verkauf|ce (?:nom de )?domaine est (?:à vendre|réservé|enregistré)|dominio in vendita|dit domein is (?:te koop|geregistreerd|gereserveerd)|domena (?:jest )?(?:na sprzedaż|zaparkowana)/i;
const CHALLENGE = /just a moment\.\.\.|attention required! \| cloudflare|checking your browser|verify(?:ing)? (?:that )?you are (?:a )?human|access denied|request blocked|403 forbidden|captcha|ddos protection|pardon our interruption|please enable (?:js|javascript|cookies)/i;
const GENERIC_TITLE = /^(?:home|home ?page|index|untitled(?: document)?|welcome|new page|page 1|my (?:site|website|blog)|website|startseite|inicio|início|accueil|homepagina|document|default|title)$/i;
const VAGUE_LINK = /^(?:click here|here|read more|more|learn more|this link|link|details|more info|info|see more|find out more|continue reading)[\s.»›>→…]*$/i;
const PHONE_OR_EMAIL = /[\w.+-]+(?:@|\s?\[at\]\s?|\s?\(at\)\s?)[\w-]+\.\w{2,}|(?:\+|\(0|\b0)\d[\d\s().\-/]{6,}\d|\b\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b|\b\d{2,4}[-\s.]\d{3,4}[-\s.]\d{3,4}\b/;
const SPAM = wholeWords(/\b(?:casinos?|viagra|cialis|payday loans?|sports? ?betting|betting site|replica watches|escorts?|jackpot|slots? online|online slots|poker online|bet365|situs (?:slot|judi)|slot gacor|judi online|togel|porn)\b|\b(?:gucci|louis vuitton|moncler|louboutin|coach|mulberry|oakley|michael kors|canada goose) (?:outlet|bags?|sale)\b|cheap (?:jordans|jerseys)/i);
const EU_TLD = /\.(?:at|be|bg|hr|cy|cz|dk|ee|fi|fr|de|gr|hu|ie|it|lv|lt|lu|mt|nl|pl|pt|ro|sk|si|es|se|eu|uk|no|is|ch)$/i;

function host(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
}

const tag = (el: Element, $: Dom) => clip(clean(($.html(el) ?? "").replace(/<(svg|style|script)[\s\S]*?<\/\1>/gi, "")), 170);
const obs = (quote: string, where: string): Evidence => ({ quote, where, observed: true });

export function auditWebsite(site: SiteInput, sector: Sector, asOf: Date): MaterialResult {
  const pages: Page[] = site.pages.map((p) => {
    const $ = loadDom(p.html);
    const blocks = textBlocks($, p.url);
    const words = blocks.reduce((n, b) => n + countWords(b.text), 0);
    return { url: p.url, path: pathOf(p.url), $, html: p.html, blocks, words, status: p.status ?? 200 };
  });
  const home = pages[0];
  const name = host(home?.url ?? site.requestedUrl) || site.requestedUrl;
  const allText = pages.flatMap((p) => p.blocks);
  const joined = allText.map((b) => b.text).join(" ");
  const language = detectLanguage(joined);
  const words = pages.reduce((n, p) => n + p.words, 0);
  const asset: AssetSummary = {
    material: "website", name, language, words, assessed: true,
    detail: `${pages.length} ${pages.length === 1 ? "page" : "pages"} read: ${pages.map((p) => p.path).join(", ")}`,
  };
  const limitations: string[] = [];
  const fail = (note: string): MaterialResult => ({ asset: { ...asset, assessed: false, note }, findings: [], passed: [], limitations: [`${name}: ${note}`], text: [] });

  if (!home) return fail("The website could not be read, so nothing on it was assessed.");
  const title = clean(home.$("title").not("svg title").first().text());
  const homeText = `${title} ${home.blocks.map((b) => b.text).join(" ")}`;
  if (home.status >= 400) return fail(`The website answered with error ${home.status}, so nothing on it was assessed.`);
  if (home.words < 250 && CHALLENGE.test(homeText)) return fail("The website showed a security check instead of its content, so nothing on it was assessed. Paste the page text as a sales document to audit the wording.");
  if (home.words < 150 && NOT_A_SITE.test(homeText)) return fail("The address shows a parked, suspended or unfinished page, not a working website.");
  if (home.$("frameset").length) return fail("The website is built with frames, which hide the content from this audit.");

  // Raw {{placeholders}} mean the real words are filled in later, by the browser.
  const unfilled = home.blocks.filter((b) => /\{\{[^}]+\}\}/.test(b.text)).length;
  if (unfilled >= 5 && unfilled > home.blocks.length / 4) return fail("The page is filled in by scripts in the visitor’s browser, so its content could not be read.");

  // A page that is mostly built in the browser arrives nearly empty. Judge what is
  // there, but never conclude that something is missing.
  const thin = home.words < 60;
  const appShell = thin && home.$("script").length > 0;
  if (home.words < 8 && !home.$("img").length) return fail("The page arrives almost empty and is filled in by scripts in the visitor’s browser, so its content could not be read.");
  if (thin) limitations.push(`${name}: the home page contains very little readable text (${home.words} words)${appShell ? " and may be completed by scripts in the browser" : ""}. Checks that rely on something being missing were skipped.`);

  const findings: RawFinding[] = [];
  const passed: PassedCheck[] = [];
  const check = (ruleId: string, label: string, finding: RawFinding | null | false | undefined, applicable = true) => {
    if (!applicable) return;
    if (finding) findings.push(finding);
    else passed.push({ ruleId, label, asset: name });
  };

  // ── Visibility and technical ──────────────────────────────────────
  const robots = pages.filter((p) => /(?:^|[\s,])(?:noindex|none)\s*(?:,|$)/i.test(p.$('meta[name="robots" i], meta[name="googlebot" i]').map((_, e) => p.$(e).attr("content") ?? "").get().join(",")));
  check("site-noindex", "Search engines are allowed to list the home page", robots.includes(home) && {
    ruleId: "site-noindex", dimension: "Visibility and technical", severity: "critical", confidence: "confirmed",
    title: "The home page tells search engines not to list it",
    impact: "Anyone who searches for the company by name or service will not find this page. This is usually a setting left over from before launch.",
    evidence: [{ quote: tag(home.$('meta[name="robots" i], meta[name="googlebot" i]').get(0) as Element, home.$), where: `${home.path}, page head` }],
    occurrences: 1, fix: "Remove the noindex instruction, then ask Google Search Console to index the page again.",
    example: '<meta name="robots" content="index, follow">', authorities: ["google-noindex"], effort: "Under an hour",
  });

  const https = /^https:/i.test(home.url);
  check("site-https", "The website opens over a secure connection", !https && {
    ruleId: "site-https", dimension: "Trust and credibility", severity: "high", confidence: "confirmed",
    title: "The website opens without a secure connection",
    impact: "Browsers label the address “Not secure” next to your name. Visitors hesitate to fill in a form or pay on a page with that label.",
    evidence: [obs(`The page was served from ${home.url}`, home.path)], occurrences: 1,
    fix: "Turn on a TLS certificate with your host (most include one free) and redirect every http address to https.",
    authorities: [], effort: "A few hours",
  });

  if (https) {
    const mixed = pages.flatMap((p) => p.$('script[src^="http://" i], link[rel~="stylesheet" i][href^="http://" i], img[src^="http://" i], iframe[src^="http://" i]').toArray().map((e) => ({ quote: tag(e as Element, p.$), where: p.path })));
    check("site-mixed", "Everything on the secure pages loads securely", mixed.length > 0 && {
      ruleId: "site-mixed", dimension: "Visibility and technical", severity: "low", confidence: "confirmed",
      title: "Secure pages load some files over an insecure connection",
      impact: "Browsers block or silently rewrite these requests, so images, styling or features can disappear for some visitors.",
      evidence: mixed.slice(0, 4), occurrences: mixed.length, fix: "Change http:// to https:// in these addresses.", authorities: [], effort: "Under an hour",
    });
  }

  const titleBad = !title ? "empty" : GENERIC_TITLE.test(title) ? "generic" : null;
  check("site-title", "The home page has a descriptive title", titleBad && {
    ruleId: "site-title", dimension: "Visibility and technical", severity: "high", confidence: "confirmed",
    title: titleBad === "empty" ? "The home page has no title" : "The home page title does not say who you are",
    impact: "The title is the blue line people see in search results and the label on the browser tab. Without it, a searcher has no reason to pick you.",
    evidence: [titleBad === "empty" ? obs("No text in the page’s <title> element", `${home.path}, page head`) : { quote: `<title>${title}</title>`, where: `${home.path}, page head` }],
    occurrences: 1, fix: "Write what you do, where, and your name, in about 60 characters.",
    example: "<title>Emergency plumber in Leeds, 24 hours | Hartley Plumbing</title>", authorities: ["google-title", "wcag-2.4.2"], effort: "Under an hour",
  });

  const desc = clean(home.$('meta[name="description" i]').first().attr("content") ?? "");
  check("site-description", "The home page has a search description", !desc && {
    ruleId: "site-description", dimension: "Visibility and technical", severity: "medium", confidence: "confirmed",
    title: "No description for search results",
    impact: "Google writes its own snippet from whatever it finds, often a menu or a cookie notice. That is the only sales text most searchers see before choosing.",
    evidence: [obs("No meta description with text was found", `${home.path}, page head`)], occurrences: 1,
    fix: "Add one or two sentences, up to about 155 characters, that say what you offer, to whom, and what to do next.",
    example: '<meta name="description" content="Family-run dental clinic in Porto. Same-week appointments, clear prices, English and Portuguese spoken. Book online.">',
    authorities: ["google-snippet"], effort: "Under an hour",
  });

  const viewport = home.$('meta[name="viewport" i]').first().attr("content") ?? "";
  check("site-viewport", "Pages are set up for phones", !viewport && {
    ruleId: "site-viewport", dimension: "Path to purchase", severity: "high", confidence: "confirmed",
    title: "The website is not set up for phones",
    impact: "Phones shrink the desktop page until the text is unreadable and the buttons are too small to tap. Visitors on a phone go back to the results.",
    evidence: [obs("No viewport setting was found in the page head", `${home.path}, page head`)], occurrences: 1,
    fix: "Add the viewport tag and check every template on a phone. Older sites usually need a responsive theme.",
    example: '<meta name="viewport" content="width=device-width, initial-scale=1">', authorities: ["google-mobile"], effort: "A few days",
  });
  const scale = viewport.match(/maximum-scale\s*=\s*([\d.]+)/i);
  const zoomLocked = /user-scalable\s*=\s*(?:no|0)\b/i.test(viewport) || (scale && parseFloat(scale[1]) < 2);
  check("a11y-zoom", "Visitors can zoom in", zoomLocked && {
    ruleId: "a11y-zoom", dimension: "Accessibility", severity: "medium", confidence: "confirmed",
    title: "Zooming is switched off on phones",
    impact: "People with low vision, and many over 45, enlarge text to read it. Some browsers ignore this setting, but where it applies they cannot read your offer.",
    evidence: [{ quote: tag(home.$('meta[name="viewport" i]').get(0) as Element, home.$), where: `${home.path}, page head` }], occurrences: 1,
    fix: "Remove user-scalable=no and maximum-scale.", example: '<meta name="viewport" content="width=device-width, initial-scale=1">',
    authorities: ["wcag-1.4.4", "ada", "eaa"], effort: "Under an hour",
  }, Boolean(viewport));

  const og = home.$('meta[property^="og:" i], meta[name^="og:" i], meta[name^="twitter:" i]').length;
  check("site-social-preview", "Shared links show a preview", !og && {
    ruleId: "site-social-preview", dimension: "Visibility and technical", severity: "low", confidence: "confirmed",
    title: "Shared links have no preview",
    impact: "When a happy client sends your address on WhatsApp, LinkedIn or Facebook, it arrives without your chosen title or picture, so fewer people open it.",
    evidence: [obs("No Open Graph or Twitter card tags were found", `${home.path}, page head`)], occurrences: 1,
    fix: "Add og:title, og:description and og:image to every page.", example: '<meta property="og:title" content="Hartley Plumbing: 24-hour plumber in Leeds">', authorities: [], effort: "Under an hour",
  });

  const structured = pages.some((p) => /application\/ld\+json/i.test(p.html) || p.$("[itemtype*='schema.org' i], [typeof], [vocab]").length > 0);
  check("site-schema", "Business details are marked up for search engines", !structured && {
    ruleId: "site-schema", dimension: "Visibility and technical", severity: "low", confidence: "confirmed",
    title: "Search engines get no structured business details",
    impact: "Opening hours, address and ratings are less likely to appear beside your name in search results.",
    evidence: [obs("No schema.org data was found on the pages read", pages.map((p) => p.path).join(", "))], occurrences: 1,
    fix: "Add Organization or LocalBusiness data with your name, address, phone and hours.",
    example: '{"@context":"https://schema.org","@type":"LocalBusiness","name":"…","telephone":"…"}', authorities: ["google-schema"], effort: "A few hours",
  });

  const broken = site.brokenLinks ?? [];
  check("site-broken-links", "Main links lead to working pages", broken.length > 0 && {
    ruleId: "site-broken-links", dimension: "Path to purchase", severity: "high", confidence: "confirmed",
    title: broken.length === 1 ? "A main link leads to an error page" : "Main links lead to error pages",
    impact: "Someone who clicked was interested. An error page ends the visit at the moment they were ready to know more.",
    evidence: broken.slice(0, 5).map((b) => obs(`${b.url} answered with error ${b.status}`, `linked from ${pathOf(b.from)}`)), occurrences: broken.length,
    fix: "Restore each page, or redirect its address to the closest live one.", authorities: [], effort: "A few hours",
  }, site.brokenLinks !== undefined);

  // ── Accessibility ─────────────────────────────────────────────────
  const noLang = pages.filter((p) => !clean(p.$("html").attr("lang") ?? p.$("html").attr("xml:lang") ?? ""));
  check("a11y-lang", "The page declares its language", noLang.length > 0 && {
    ruleId: "a11y-lang", dimension: "Accessibility", severity: "medium", confidence: "confirmed",
    title: "The page does not say what language it is in",
    impact: "Screen readers may read your text with the wrong pronunciation, and browsers may offer a wrong translation to foreign visitors.",
    evidence: noLang.slice(0, 5).map((p) => obs("The <html> element has no lang attribute", p.path)), occurrences: noLang.length,
    fix: "Add the language code to the html element of every template.", example: `<html lang="${/^[a-z]{2}$/.test(language) ? language : "en"}">`,
    authorities: ["wcag-3.1.1", "eaa"], effort: "Under an hour",
  });

  const seenImg = new Set<string>();
  const bareImg = new Set<string>();
  const noAlt: Evidence[] = [];
  let images = 0;
  for (const p of pages) {
    p.$("img").each((_, e) => {
      const $e = p.$(e);
      const w = parseInt($e.attr("width") ?? "", 10);
      if (isHidden(p.$, e) || $e.parents("noscript").length || w === 1 || /^(presentation|none)$/.test($e.attr("role") ?? "")) return;
      const src = $e.attr("src") ?? $e.attr("data-src") ?? "";
      const bare = $e.attr("alt") === undefined && !$e.attr("aria-label") && !$e.attr("aria-labelledby") && !$e.attr("title");
      // Logos and icons repeat on every page, so each picture counts once.
      if (!src || !seenImg.has(src)) images++;
      if (bare && (!src || !bareImg.has(src))) noAlt.push({ quote: tag(e, p.$), where: p.path });
      if (bare) bareImg.add(src);
      seenImg.add(src);
    });
  }
  check("a11y-alt", "Images have text alternatives", noAlt.length > 0 && {
    ruleId: "a11y-alt", dimension: "Accessibility", severity: noAlt.length >= 5 && noAlt.length / images > 0.4 ? "high" : "medium", confidence: "confirmed",
    title: `${noAlt.length} of ${images} images have no text alternative`,
    impact: "Blind visitors hear a file name or nothing where you show your work. Search engines also learn less about what you sell.",
    evidence: noAlt.slice(0, 4), occurrences: noAlt.length,
    fix: "Describe what each image shows in a few words. For pure decoration, add an empty alt=\"\" so screen readers skip it.",
    example: '<img src="kitchen.jpg" alt="Oak kitchen with a marble island, fitted in 2025">', authorities: ["wcag-1.1.1", "ada", "eaa"], effort: "A few hours",
  }, images > 0);

  const namelessSeen = new Set<string>();
  const nameless: Evidence[] = [];
  for (const p of pages) {
    p.$("a[href], button, input[type=submit], input[type=button], input[type=image]").each((_, e) => {
      const $e = p.$(e);
      if (isHidden(p.$, e) || /^(presentation|none)$/.test($e.attr("role") ?? "")) return;
      if ($e.is("input[type=submit]")) return; // browsers supply a default name
      if (accessibleName(p.$, e)) return;
      if ($e.is("input[type=image]") && $e.attr("alt")) return;
      if ($e.is("a") && !$e.children().length) return; // empty anchors take no space and no focus target a person can see
      if (/email-protection/.test($e.attr("href") ?? "")) return; // the address is filled in by a script
      const key = $e.attr("href") ?? $e.attr("class") ?? tag(e, p.$);
      if (namelessSeen.has(key)) return;
      namelessSeen.add(key);
      nameless.push({ quote: tag(e, p.$), where: p.path });
    });
  }
  check("a11y-names", "Links and buttons have names", nameless.length > 0 && {
    ruleId: "a11y-names", dimension: "Accessibility", severity: nameless.length >= 5 ? "high" : "medium", confidence: "confirmed",
    title: `${nameless.length} ${nameless.length === 1 ? "link or button has" : "links or buttons have"} no name`,
    impact: "A screen reader announces “link” or “button” and nothing else. Voice-control users cannot ask for it. Menu, basket and social icons are the usual cause.",
    evidence: nameless.slice(0, 4), occurrences: nameless.length, fix: "Add an aria-label to icon-only controls, or alt text to the image inside the link.",
    example: '<a href="/cart" aria-label="Shopping basket">…</a>', authorities: ["wcag-4.1.2", "wcag-2.4.4", "ada", "eaa"], effort: "A few hours",
  });

  const unlabelled: Evidence[] = [];
  let fields = 0;
  for (const p of pages) {
    p.$("input, select, textarea").each((_, e) => {
      const $e = p.$(e);
      const type = ($e.attr("type") ?? "text").toLowerCase();
      if (/^(hidden|submit|button|image|reset)$/.test(type) || isHidden(p.$, e)) return;
      if (/honey|\bhidden\b|\bhp\b|leave.?blank|website_url|g-recaptcha/i.test(`${$e.attr("name")} ${$e.attr("id")} ${$e.attr("class")}`) || $e.attr("tabindex") === "-1") return;
      fields++;
      const id = $e.attr("id");
      const labelled = $e.closest("label").length > 0 || (id && p.$("label").toArray().some((l) => p.$(l).attr("for") === id)) || $e.attr("aria-label") || $e.attr("aria-labelledby") || $e.attr("title");
      if (!labelled) unlabelled.push({ quote: tag(e, p.$), where: p.path });
    });
  }
  check("a11y-labels", "Form fields have labels", unlabelled.length > 0 && {
    ruleId: "a11y-labels", dimension: "Accessibility", severity: unlabelled.length >= 3 ? "high" : "medium", confidence: "confirmed",
    title: `${unlabelled.length} of ${fields} form fields have no label`,
    impact: "Hint text inside a box vanishes as soon as someone types, and assistive technology may not read it. People abandon forms they are unsure how to fill in.",
    evidence: unlabelled.slice(0, 4), occurrences: unlabelled.length, fix: "Put a visible label above each field and tie it to the field with for and id.",
    example: '<label for="email">Email address</label> <input id="email" type="email" autocomplete="email">', authorities: ["wcag-1.3.1", "wcag-4.1.2", "ada", "eaa"], effort: "A few hours",
  }, fields > 0);

  const headings = home.$("h1").toArray().filter((e) => clean(home.$(e).text()) || home.$(e).find("img[alt]").length);
  check("site-h1", "The home page has a main heading", headings.length === 0 && {
    ruleId: "site-h1", dimension: "Clarity of message", severity: "medium", confidence: "confirmed",
    title: "The home page has no main heading",
    impact: "The main heading is where visitors, search engines and screen readers look first to learn what you do.",
    evidence: [obs("No <h1> element with text was found", home.path)], occurrences: 1, fix: "Add one h1 that says what you do and for whom.",
    example: "<h1>Accounting for restaurants in Greater Manchester</h1>", authorities: ["wcag-1.3.1"], effort: "Under an hour",
  }, !thin);

  const loud = pages.flatMap((p) => p.$("video[autoplay], audio[autoplay]").toArray().filter((e) => p.$(e).attr("muted") === undefined).map((e) => ({ quote: tag(e as Element, p.$), where: p.path })));
  if (loud.length) check("a11y-autoplay", "", {
    ruleId: "a11y-autoplay", dimension: "Accessibility", severity: "medium", confidence: "probable",
    title: "Media is set to play with sound on arrival", impact: "Unexpected sound makes people close the tab, and it talks over a screen reader.",
    evidence: loud.slice(0, 3), occurrences: loud.length, fix: "Add muted, or let the visitor press play.", example: "<video autoplay muted playsinline controls>", authorities: ["wcag-1.4.2"], effort: "Under an hour",
  });

  // ── Trust ─────────────────────────────────────────────────────────
  const filler = pages.flatMap((p) => p.blocks.filter((b) => PLACEHOLDER.test(b.text)).map((b) => ({ quote: clip(b.text), where: b.where })));
  if (PLACEHOLDER.test(`${title} ${desc}`)) filler.push({ quote: clip(PLACEHOLDER.test(title) ? title : desc), where: `${home.path}, page head` });
  check("site-placeholder", "No template text was left on the site", filler.length > 0 && {
    ruleId: "site-placeholder", dimension: "Trust and credibility", severity: "high", confidence: "confirmed",
    title: "Template text was left on the live website", impact: "Visitors read it as “nobody checked this”, and wonder what else has not been checked.",
    evidence: filler.slice(0, 5), occurrences: filler.length, fix: "Replace or delete every block of sample text.", authorities: [], effort: "Under an hour",
  });

  // Text about gambling or pills on, say, a bakery’s site is almost always planted by an intruder.
  const spam = SPAM.test(name) ? [] : home.blocks.filter((b) => SPAM.test(b.text));
  const spamWords = spam.reduce((n, b) => n + (b.text.match(new RegExp(SPAM.source, "gi")) ?? []).length, 0);
  check("site-spam", "No sign of planted spam", (spam.length >= 3 || spamWords >= 4) && {
    ruleId: "site-spam", dimension: "Trust and credibility", severity: "critical", confidence: "probable",
    title: "The home page carries gambling, pills or adult text that may have been planted",
    impact: "Visitors think they have reached the wrong site, and search engines warn people away from sites they believe are hacked. If this is your real business, ignore this finding.",
    evidence: spam.slice(0, 4).map((b) => ({ quote: clip(b.text), where: b.where })), occurrences: spam.length,
    fix: "Ask your web host to scan for intrusions, remove the added pages, change every password and update the site software. If you no longer own the address, tell your clients which one to use.", authorities: [], effort: "A few days",
  });

  const year = asOf.getFullYear();
  const years: { y: number; e: Evidence }[] = [];
  for (const p of pages) for (const b of p.blocks) {
    const m = b.text.match(/(?:©|\(c\)|copyright|&copy;)[^\d]{0,60}(?<!\d)((?:19|20)\d\d)(?!\d)(?:\s*[-–—/]\s*((?:19|20)?\d\d))?|((?:19|20)\d\d)(?:\s*[-–—]\s*((?:19|20)\d\d))?\s*(?:©|\(c\))/i);
    if (m) {
      if (b.text.includes(String(year))) { years.push({ y: year, e: { quote: "", where: b.where } }); continue; }
      const nums = [m[1], m[2], m[3], m[4]].filter(Boolean).map((n) => (n.length === 2 ? 2000 + +n : +n)).filter((n) => n <= year + 1 && !new RegExp(`since\\s*${n}`, "i").test(b.text));
      if (nums.length) years.push({ y: Math.max(...nums), e: { quote: clip(b.text, 140), where: b.where } });
    }
  }
  const newest = years.sort((a, b) => b.y - a.y)[0];
  check("site-stale-year", "The copyright year is current", newest && year - newest.y >= 2 && {
    ruleId: "site-stale-year", dimension: "Trust and credibility", severity: "low", confidence: "confirmed",
    title: `The footer still says ${newest.y}`, impact: "A date this old makes visitors ask whether you are still trading and whether the prices are right.",
    evidence: [newest.e], occurrences: 1, fix: "Print the year automatically, and check the rest of the page for other old dates.", authorities: [], effort: "Under an hour",
  }, Boolean(newest));

  const deadSocial: Evidence[] = [];
  const socialSeen = new Set<string>();
  for (const p of pages) p.$("a[href]").each((_, e) => {
    try {
      const u = new URL(p.$(e).attr("href")!, p.url);
      const m = u.hostname.match(SOCIAL_HOST);
      if (m && /^\/?$/.test(u.pathname) && !u.search && !u.hash && !socialSeen.has(m[1])) {
        socialSeen.add(m[1]);
        deadSocial.push({ quote: tag(e, p.$), where: p.path });
      }
    } catch { /* not a URL */ }
  });
  check("site-dead-social", "Social links lead to the company’s own pages", deadSocial.length > 0 && {
    ruleId: "site-dead-social", dimension: "Trust and credibility", severity: "medium", confidence: "confirmed",
    title: "Social media icons lead to the network’s front page, not yours", impact: "People click these to see whether you are real and active. They land on a login screen instead.",
    evidence: deadSocial.slice(0, 5), occurrences: deadSocial.length, fix: "Link each icon to your own profile, or remove it.", authorities: [], effort: "Under an hour",
  });

  // ── Path to purchase ──────────────────────────────────────────────
  const anyLink = (re: RegExp) => pages.some((p) => p.$("a[href], area[href]").toArray().some((e) => re.test(`${accessibleName(p.$, e)} ${safeDecode(p.$(e).attr("href") ?? "")}`)));
  const direct = pages.some((p) => p.$('a[href^="tel:" i], a[href^="mailto:" i], a[href*="wa.me" i], a[href*="whatsapp" i], a[href*="maps.google" i], a[href*="google.com/maps" i], a[href*="goo.gl/maps" i], a[href*="maps.app" i], a[href*="m.me/" i], a[href*="calendly" i], address').length > 0 || p.$("textarea, input[type=email], input[type=tel]").length > 0);
  const written = PHONE_OR_EMAIL.test(joined) || /data-cfemail|cdn-cgi\/l\/email-protection/i.test(home.html);
  const reachable = direct || written || anyLink(CONTACT);
  // When the menu is made of unnamed pictures, a contact link may be there that only sighted visitors can see.
  const unreadableMenu = home.$("a[href]").toArray().filter((e) => !accessibleName(home.$, e) && !isHidden(home.$, e)).length >= 3;
  check("site-contact", "Visitors can find a way to get in touch", !reachable && {
    ruleId: "site-contact", dimension: "Path to purchase", severity: "critical", confidence: "probable",
    title: "No way to contact the company was found",
    impact: "A visitor who wants to buy has no next step. It also makes the business look unverifiable.",
    evidence: [obs("No phone number, email address, contact form, map or contact link was found", pages.map((p) => p.path).join(", "))], occurrences: 1,
    fix: "Put a phone number or email in the header of every page and add a contact page.", authorities: ["ecommerce"], effort: "A few hours",
  }, !thin && !(unreadableMenu && !reachable));

  const homeWritten = PHONE_OR_EMAIL.test(home.blocks.map((b) => b.text).join(" "));
  const actions = homeWritten || home.$("a[href]").toArray().some((e) => CONTACT.test(accessibleName(home.$, e))) || home.$("a[href], button, input[type=submit], input[type=button]").toArray().some((e) => ACTION.test(accessibleName(home.$, e))) || home.$("form textarea, form input[type=email], form input[type=tel], a[href^='tel:' i], a[href*='wa.me' i]").length > 0;
  check("site-action", "The home page asks the visitor to do something", !actions && {
    ruleId: "site-action", dimension: "Path to purchase", severity: "high", confidence: "probable",
    title: "The home page never asks the visitor to do anything",
    impact: "Interested people need a clear next step. Without a button to call, book, buy or ask for a price, most read and leave.",
    evidence: [obs("No button, link or form that invites an enquiry, booking or purchase was found", home.path)], occurrences: 1,
    fix: "Choose the one action that starts a sale and put it in a button near the top, repeated at the end.", example: "Get a price in 24 hours", authorities: [], effort: "A few hours",
  }, !thin && language !== "und" && !(unreadableMenu && !actions));

  const longForms: Evidence[] = [];
  const binaryGender: Evidence[] = [];
  const strictNames: Evidence[] = [];
  for (const p of pages) {
    p.$("form").each((_, f) => {
      const required = p.$(f).find("input, select, textarea").toArray().filter((e) => !/^(hidden|submit|button|image|reset|checkbox|radio)$/i.test(p.$(e).attr("type") ?? "text") && (p.$(e).attr("required") !== undefined || p.$(e).attr("aria-required") === "true"));
      if (required.length >= 8) longForms.push(obs(`One form requires ${required.length} answers: ${clip(required.map((e) => p.$(e).attr("name") ?? p.$(e).attr("id") ?? "unnamed").join(", "), 130)}`, p.path));
    });
    p.$("select").each((_, s) => {
      const opts = p.$(s).find("option").toArray().map((o) => clean(p.$(o).text())).filter((t) => t && !/^[-–—]|select|choose|please|gender|sex\b|title/i.test(t));
      const low = opts.map((o) => o.toLowerCase().replace(/\.$/, ""));
      const only = (set: string[]) => low.length > 1 && low.every((o) => set.includes(o));
      if ((low.includes("male") && low.includes("female") && only(["male", "female"])) || only(["m", "f"]) || (low.includes("mr") && only(["mr", "mrs"]))) binaryGender.push({ quote: `Options offered: ${opts.join(", ")}`, where: p.path, observed: true });
    });
    p.$("input[pattern]").each((_, e) => {
      const pat = p.$(e).attr("pattern") ?? "";
      if (/name/i.test(`${p.$(e).attr("name")} ${p.$(e).attr("id")}`) && !/user|domain|file|company/i.test(p.$(e).attr("name") ?? "") && /^\^?\[(?:a-zA-Z|A-Za-z|a-z|A-Z)(?:\\s| )?\][+*]?(?:\{\d+,?\d*\})?\$?$/.test(pat)) strictNames.push({ quote: tag(e, p.$), where: p.path });
    });
  }
  if (longForms.length) check("site-long-form", "", {
    ruleId: "site-long-form", dimension: "Path to purchase", severity: "medium", confidence: "confirmed", title: "A form demands a lot before you have earned it",
    impact: "Every required answer gives the visitor another reason to stop.", evidence: longForms.slice(0, 3), occurrences: longForms.length,
    fix: "Ask only for what you need to reply: a name, one way to reach them, and their question. Collect the rest later.", authorities: [], effort: "A few hours",
  });
  if (binaryGender.length) check("bias-binary-form", "", {
    ruleId: "bias-binary-form", dimension: "Bias and inclusion", severity: "medium", confidence: "confirmed", title: "A form offers only two genders or two titles",
    impact: "Some customers cannot answer honestly, and women have to state their marital status. Both groups meet this at the moment of signing up.", evidence: binaryGender.slice(0, 3), occurrences: binaryGender.length,
    fix: "Drop the question unless you use the answer. If you need it, make it optional and add “another” and “prefer not to say”.", example: "Title (optional): Mr, Mrs, Ms, Miss, Mx, Dr, other", authorities: ["equality"], effort: "Under an hour",
  });
  if (strictNames.length) check("bias-name-pattern", "", {
    ruleId: "bias-name-pattern", dimension: "Bias and inclusion", severity: "high", confidence: "confirmed", title: "The form rejects real names",
    impact: "Customers called O’Brien, José or Nguyễn get an error on their own name and cannot become customers.", evidence: strictNames.slice(0, 3), occurrences: strictNames.length,
    fix: "Remove the pattern. Accept any text and only check that the field is not empty.", authorities: ["equality"], effort: "Under an hour",
  });

  const vague = pages.flatMap((p) => p.$("a[href]").toArray().filter((e) => VAGUE_LINK.test(accessibleName(p.$, e))).map((e) => ({ quote: tag(e, p.$), where: p.path })));
  check("clarity-vague-links", "Links say where they lead", vague.length >= 3 && {
    ruleId: "clarity-vague-links", dimension: "Clarity of message", severity: "low", confidence: "confirmed", title: `${vague.length} links say only “read more”, “click here” or similar`,
    impact: "People scan links to find their way. Identical links tell them nothing, and a screen reader lists them as a row of the same words.", evidence: vague.slice(0, 4), occurrences: vague.length,
    fix: "Name the destination in the link.", example: "Read more → See our wedding menus", authorities: ["wcag-2.4.4"], effort: "A few hours",
  }, language === "en");

  // ── Legal ─────────────────────────────────────────────────────────
  const found = TRACKERS.filter(([, re]) => pages.some((p) => re.test(p.html))).map(([n]) => n);
  const collects = pages.some((p) => p.$("form").toArray().some((f) => p.$(f).find("input[type=email], input[type=tel], textarea, input[name*='mail' i], input[name*='phone' i]").length > 0));
  // French sites usually keep the privacy notice inside “mentions légales”.
  const privacyLink = anyLink(PRIVACY_STRICT) || anyLink(/mentions[- ]l[ée]gales/i) || pages.some((p) => p.$("a.privacyPolicy, a.iubenda-embed").length > 0);
  check("legal-privacy", "A privacy notice is linked", !privacyLink && {
    ruleId: "legal-privacy", dimension: "Legal and compliance", severity: "high", confidence: anyLink(PRIVACY) ? "probable" : "confirmed",
    title: "Personal data is collected without a link to a privacy notice",
    impact: "Careful buyers and every corporate purchasing team look for this link. Ad platforms ask for it, and data protection law requires the information.",
    evidence: [obs([collects && "A form asks for contact details", found.length > 0 && `Tracking code is present: ${found.join(", ")}`].filter(Boolean).join(". ") + ". No link to a privacy notice was found.", pages.map((p) => p.path).join(", "))], occurrences: 1,
    fix: "Publish a short privacy notice and link it in the footer and beside every form.", authorities: ["gdpr-13"], effort: "A few hours",
  }, !thin && (collects || found.length > 0));

  const european = EU_TLD.test(name);
  check("legal-consent", "Tracking appears to be covered by a consent tool", !pages.some((p) => CONSENT.test(p.html)) && {
    ruleId: "legal-consent", dimension: "Legal and compliance", severity: "high", confidence: "probable",
    title: "Visitor tracking runs with no sign of a consent request",
    impact: "Visitors in the EU and UK expect to be asked first. A complaint to a regulator costs far more than the banner.",
    evidence: [obs(`Tracking code found: ${found.join(", ")}. No consent tool was recognised in the page.`, home.path)], occurrences: found.length,
    fix: "Load analytics and advertising code only after the visitor agrees. If you already use a consent tool that loads later, no change is needed.", authorities: ["eprivacy", "gdpr-13"], effort: "A few hours",
  }, european && found.length > 0);

  // ── Wording ───────────────────────────────────────────────────────
  // “I”, “my” and “me” on a company site are nearly always a customer’s review, marked up or not.
  const own = language !== "en" ? allText : allText.filter((b) => !/\b(?:I|I['’](?:m|ve|d|ll)|my|me)\b/.test(b.text));
  const copy = runCopyRules(own, { material: "website", language, sector });
  findings.push(...copy.findings);
  const hit = new Set(copy.findings.map((f) => f.ruleId));
  for (const r of copy.ran) if (!hit.has(r.id)) passed.push({ ruleId: r.id, label: PASS_LABEL[r.id] ?? `No instance of: ${r.title.toLowerCase()}`, asset: name });

  if (language === "en") {
    const prose = allText.filter((b) => b.kind === "body" && !b.quoted && countWords(b.text) >= 8);
    const style = proseChecks(prose, home.path);
    check("clarity-reading", "The text is easy to read", style.reading, style.proseWords >= 150);
    check("clarity-about-us", "The text talks to the customer", style.aboutUs, style.proseWords >= 150);
  } else {
    limitations.push(`${name}: the text is ${language === "und" ? "in a language FairCheck did not recognise" : `in ${langName(language)}`}. Most wording rules are written for English, so the automatic review covers structure, access, trust and law more fully than tone.`);
  }

  if (found.length && !european) limitations.push(`${name}: tracking code was found. If you have visitors in the EU or UK, confirm that it waits for consent.`);
  if (site.capturedAt) limitations.push(`${name}: this audit used a copy of the website captured on ${site.capturedAt.slice(0, 10)}. The live website may have changed since.`);
  return { asset, findings, passed, limitations, text: allText };
}

const PASS_LABEL: Record<string, string> = {
  "claim-superlative": "No unsupported superlatives found", "claim-guarantee": "No impossible guarantees found", "claim-health": "No risky health claims found",
  "claim-income": "No earnings promises found", "clarity-jargon": "Little or no stock marketing language", "tone-insult": "The tone respects the reader",
};

function langName(code: string): string {
  return ({ es: "Spanish", pt: "Portuguese", fr: "French", de: "German", it: "Italian", nl: "Dutch", sv: "Swedish", da: "Danish or Norwegian", pl: "Polish", tr: "Turkish", id: "Indonesian or Malay", ja: "Japanese", ko: "Korean", zh: "Chinese", ru: "a Cyrillic-script language", ar: "an Arabic-script language", he: "Hebrew", el: "Greek", th: "Thai", hi: "Hindi" } as Record<string, string>)[code] ?? code;
}

function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

export function countWords(text: string): number {
  const cjk = (text.match(/[\u3040-\u30ff\u4e00-\u9fff\u0e00-\u0e7f]/g) ?? []).length;
  const rest = text.replace(/[\u3040-\u30ff\u4e00-\u9fff\u0e00-\u0e7f]/g, " ").match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu)?.length ?? 0;
  return rest + Math.round(cjk / 2);
}

function syllables(word: string): number {
  const w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (w.length <= 3) return 1;
  return Math.max(1, (w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "").replace(/^y/, "").match(/[aeiouy]{1,2}/g) ?? []).length);
}

/** Menus and spec sheets run together as “Mono Cartons Shrink Sleeves…”. They are not sentences. */
function isLabelList(s: string): boolean {
  const ws = s.match(/[A-Za-z][A-Za-z'’-]*/g) ?? [];
  return ws.length >= 8 && ws.filter((w) => /^[A-Z]/.test(w)).length / ws.length > 0.55;
}

/** Reading level and “we versus you”, for running English prose. */
export function proseChecks(blocks: TextBlock[], where: string): { reading: RawFinding | null; aboutUs: RawFinding | null; proseWords: number } {
  const sents = blocks.flatMap((b) => b.text.split(/(?<=[.!?])\s+/).map((s) => ({ s: s.trim(), where: b.where }))).filter((x) => countWords(x.s) >= 4 && !/https?:\/\//.test(x.s) && !isLabelList(x.s));
  const ws = sents.flatMap((x) => x.s.match(/[A-Za-z][A-Za-z'’-]*/g) ?? []);
  const proseWords = ws.length;
  let reading: RawFinding | null = null;
  let aboutUs: RawFinding | null = null;
  if (sents.length >= 5 && proseWords >= 150) {
    const grade = 0.39 * (proseWords / sents.length) + 11.8 * (ws.reduce((n, w) => n + syllables(w), 0) / proseWords) - 15.59;
    if (grade >= 15) {
      const longest = [...sents].sort((a, b) => countWords(b.s) - countWords(a.s)).slice(0, 3);
      reading = {
        ruleId: "clarity-reading", dimension: "Clarity of message", severity: "medium", confidence: "confirmed",
        title: `The text needs about ${Math.round(grade)} years of schooling to read comfortably`,
        impact: "Busy people skim. Long sentences and long words make them work to find the offer, and people reading in a second language give up first.",
        evidence: longest.map((x) => ({ quote: clip(x.s, 260), where: x.where })), occurrences: longest.length,
        fix: "Split sentences over 25 words, put the point first and use everyday words. Aim for the level of a national newspaper, about 9 to 11 years.", authorities: ["plain"], effort: "A few hours",
      };
    }
    const text = ` ${ws.join(" ").toLowerCase()} `;
    const we = (text.match(/ (?:we|our|us|ours|we're|we’re|we've|we’ve) /g) ?? []).length;
    const you = (text.match(/ (?:you|your|yours|you're|you’re|you'll|you’ll) /g) ?? []).length;
    if (we >= 12 && we / Math.max(1, you) >= 4) {
      const ex = sents.filter((x) => /^(?:we|our)\b/i.test(x.s)).slice(0, 4);
      aboutUs = {
        ruleId: "clarity-about-us", dimension: "Clarity of message", severity: "medium", confidence: "confirmed",
        title: `The text says “we” and “our” ${we} times and “you” and “your” ${you} ${you === 1 ? "time" : "times"}`,
        impact: "Visitors arrive with their own problem. Copy about the company leaves them to work out what is in it for them.",
        evidence: ex.length ? ex.map((x) => ({ quote: clip(x.s), where: x.where })) : [obs(`Counted across ${proseWords} words`, where)], occurrences: we,
        fix: "Rewrite each opening sentence so that the customer is its subject.", example: "Before: “We offer a wide range of boilers.”  After: “You choose the boiler. We fit it the same week.”", authorities: ["plain"], effort: "A few hours",
      };
    }
  }
  return { reading, aboutUs, proseWords };
}
