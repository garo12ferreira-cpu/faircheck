// Labelled audit cases: each states what the audit must find and must not find.
// The companies are invented. Half the cases are harmless lookalikes, because a
// report that accuses people wrongly is worse than one that misses something.

import type { AdPlatform, AuditInput, SalesKind, Sector } from "../lib/audit/types";

export type Case = { id: string; group: string; input: AuditInput; expect?: string[]; forbid?: string[]; clean?: boolean; notAssessed?: boolean };

const asOf = "2026-12-28T00:00:00Z";
const out: Case[] = [];
type Label = Pick<Case, "expect" | "forbid" | "clean" | "notAssessed">;

// ── Websites ────────────────────────────────────────────────────────
const HEAD = `<meta charset="utf-8"><title>Garden design in Bristol | Fern & Stone</title><meta name="description" content="Garden design and planting in Bristol. Free first visit."><meta name="viewport" content="width=device-width, initial-scale=1"><meta property="og:title" content="Fern & Stone"><script type="application/ld+json">{"@type":"LocalBusiness"}</script>`;
const BODY = `<header><nav><a href="/">Fern & Stone</a><a href="/work">Our gardens</a><a href="/contact">Contact</a></nav></header>
<main><h1>Garden design in Bristol</h1><p>You tell us how you want to use your garden. We draw it, price it and plant it, usually within eight weeks.</p>
<p>Your first visit is free. You get a drawing, a plant list and a fixed price before you decide anything.</p>
<img src="g.jpg" alt="Gravel garden with grasses"><h2>What it costs</h2><p>A small garden starts at £2,400, including plants. You pay a third when work begins and the rest when you are happy.</p><a class="button" href="/contact">Book a free visit</a></main>
<footer><p>12 Mill Lane, Bristol. <a href="tel:+441170000000">0117 000 0000</a></p><a href="/privacy">Privacy</a><p>© 2026 Fern & Stone</p></footer>`;
const page = (head = HEAD, body = BODY, attrs = ' lang="en"') => `<!DOCTYPE html><html${attrs}><head>${head}</head><body>${body}</body></html>`;
const plus = (html: string) => BODY.replace("</main>", `${html}</main>`);
const web = (id: string, html: string, label: Label, o: { url?: string; status?: number; broken?: boolean; sector?: Sector } = {}) =>
  out.push({ id: `web-${id}`, group: "Website, labelled", ...label, input: { company: "Fern & Stone", asOf, sector: o.sector, site: { requestedUrl: "https://fernandstone.co.uk", pages: [{ url: o.url ?? "https://fernandstone.co.uk/", html, status: o.status }], brokenLinks: o.broken ? [{ url: "https://fernandstone.co.uk/work", status: 404, from: "https://fernandstone.co.uk/" }] : [] } } });

web("good-site", page(), { clean: true });
web("noindex", page(HEAD + '<meta name="robots" content="noindex,follow">'), { expect: ["site-noindex"] });
web("index-allowed", page(HEAD + '<meta name="robots" content="index, follow, max-image-preview:large">'), { clean: true });
web("http", page(), { expect: ["site-https"] }, { url: "http://fernandstone.co.uk/" });
web("no-title", page(HEAD.replace(/<title>.*?<\/title>/, "")), { expect: ["site-title"] });
web("title-home", page(HEAD.replace(/<title>.*?<\/title>/, "<title>Home</title>")), { expect: ["site-title"] });
web("svg-title-only", page(HEAD.replace(/<title>.*?<\/title>/, ""), BODY + "<svg><title>Logo</title></svg>"), { expect: ["site-title"] });
web("no-description", page(HEAD.replace(/<meta name="description"[^>]*>/, "")), { expect: ["site-description"] });
web("description-uppercase", page(HEAD.replace('name="description"', 'NAME="Description"')), { clean: true });
web("no-viewport", page(HEAD.replace(/<meta name="viewport"[^>]*>/, "")), { expect: ["site-viewport"] });
web("zoom-off", page(HEAD.replace("initial-scale=1", "initial-scale=1, user-scalable=no")), { expect: ["a11y-zoom"] });
web("zoom-max1", page(HEAD.replace("initial-scale=1", "initial-scale=1.0, maximum-scale=1.0")), { expect: ["a11y-zoom"] });
web("zoom-max5", page(HEAD.replace("initial-scale=1", "initial-scale=1, maximum-scale=5")), { clean: true });
web("no-og", page(HEAD.replace(/<meta property="og[^>]*>/, "")), { expect: ["site-social-preview"] });
web("no-schema", page(HEAD.replace(/<script type="application\/ld[\s\S]*?<\/script>/, "")), { expect: ["site-schema"] });
web("microdata", page(HEAD.replace(/<script type="application\/ld[\s\S]*?<\/script>/, ""), BODY + '<div itemscope itemtype="https://schema.org/Store"></div>'), { clean: true });
web("broken-link", page(), { expect: ["site-broken-links"] }, { broken: true });
web("mixed", page(HEAD, plus('<img src="http://cdn.example.com/a.jpg" alt="Pond">')), { expect: ["site-mixed"] });
web("plain-http-link", page(HEAD, plus('<a href="http://partner.example.org">Our tree nursery</a>')), { clean: true });
web("no-lang", page(HEAD, BODY, ""), { expect: ["a11y-lang"] });
web("alt-missing", page(HEAD, plus('<img src="1.jpg"><img src="2.jpg">')), { expect: ["a11y-alt"] });
web("alt-empty-ok", page(HEAD, plus('<img src="leaf.svg" alt="">')), { clean: true });
web("tracking-pixel-ok", page(HEAD, plus('<img src="https://t.example.com/p" width="1" height="1">')), { clean: true });
web("hidden-img-ok", page(HEAD, plus('<div style="display:none"><img src="x.jpg"></div>')), { clean: true });
web("icon-link", page(HEAD, plus('<a href="/cart"><i class="fa fa-cart"></i></a>')), { expect: ["a11y-names"] });
web("icon-link-labelled", page(HEAD, plus('<a href="/cart" aria-label="Basket"><i class="fa fa-cart"></i></a>')), { clean: true });
web("img-link-alt", page(HEAD, plus('<a href="/work"><img src="w.jpg" alt="See our gardens"></a>')), { clean: true });
web("svg-title-link", page(HEAD, plus('<a href="/cart"><svg><title>Basket</title></svg></a>')), { clean: true });
web("no-labels", page(HEAD, plus('<form><input name="n" placeholder="Name"><input type="email" name="e" placeholder="Email"><textarea name="m"></textarea><button>Send</button></form>')), { expect: ["a11y-labels"] });
web("labels-ok", page(HEAD, plus('<form><label for="n">Name</label><input id="n"><label>Email <input type="email"></label><input type="hidden" name="t"><button>Send</button></form>')), { clean: true });
web("honeypot-ok", page(HEAD, plus('<form><label for="n">Name</label><input id="n"><input name="website_url" tabindex="-1"><button>Send</button></form>')), { clean: true });
web("no-h1", page(HEAD, BODY.replace(/<h1>.*?<\/h1>/, "")), { expect: ["site-h1"] });
web("h1-logo", page(HEAD, BODY.replace(/<h1>.*?<\/h1>/, '<h1><img src="l.png" alt="Fern & Stone garden design"></h1>')), { clean: true });
web("autoplay", page(HEAD, plus('<video autoplay src="v.mp4"></video>')), { expect: ["a11y-autoplay"] });
web("autoplay-muted", page(HEAD, plus('<video autoplay muted src="v.mp4"></video>')), { clean: true });
web("lorem", page(HEAD, plus("<p>Lorem ipsum dolor sit amet, consectetur adipiscing elit.</p>")), { expect: ["site-placeholder"] });
web("wordpress-tagline", page(HEAD.replace("Garden design in Bristol | Fern & Stone", "Fern & Stone – Just another WordPress site")), { expect: ["site-placeholder"] });
web("stale-year", page(HEAD, BODY.replace("© 2026", "© 2019")), { expect: ["site-stale-year"] });
web("year-range", page(HEAD, BODY.replace("© 2026", "© 2009–2026")), { clean: true });
web("year-last", page(HEAD, BODY.replace("© 2026", "Copyright 2025")), { clean: true });
web("dead-social", page(HEAD, plus('<a href="https://www.facebook.com/">Facebook</a>')), { expect: ["site-dead-social"] });
web("real-social", page(HEAD, plus('<a href="https://www.facebook.com/fernandstone">Facebook</a>')), { clean: true });
const STRIPPED = BODY.replace(/<a href="tel[^>]*>.*?<\/a>/, "").replace(/<a[^>]*contact[^>]*>.*?<\/a>/g, "").replace("Your first visit is free.", "The first visit is free.");
web("no-contact", page(HEAD, STRIPPED), { expect: ["site-contact", "site-action"] });
web("phone-as-text", page(HEAD, STRIPPED.replace("Bristol. ", "Bristol. Ring 0117 496 0000.") + '<a href="/quote">Get a quote</a>'), { clean: true });
web("contact-german", `<!DOCTYPE html><html lang="de"><head>${HEAD}</head><body><h1>Gartenplanung in Köln</h1><p>Sie sagen uns, wie Sie den Garten nutzen möchten. Wir zeichnen ihn, nennen einen festen Preis und pflanzen ihn mit Ihnen. Der erste Termin ist kostenlos und dauert etwa eine Stunde. Danach bekommen Sie einen Plan, eine Pflanzenliste und ein Angebot. Sie entscheiden in Ruhe, ob der Entwurf zu Ihnen passt, und wir beginnen nach der Zusage.</p><a href="/kontakt">Termin vereinbaren</a><a href="/datenschutz">Datenschutz</a></body></html>`, { clean: true }, { url: "https://gartenkoeln.de/" });
web("contact-japanese", `<!DOCTYPE html><html lang="ja"><head>${HEAD}</head><body><h1>京都の庭づくり</h1><p>お客様のご希望をうかがい、図面と見積もりをお作りします。初回のご相談は無料です。小さな庭から大きな庭まで、季節の植物を使って設計します。工事は通常八週間ほどで終わります。お支払いは工事の開始時と完了時の二回です。植えた後の手入れの方法もていねいにご説明しますので、はじめての方も安心してお任せください。</p><a href="/toiawase">お問い合わせ</a></body></html>`, { clean: true }, { url: "https://niwa-kyoto.jp/" });
web("form-no-privacy", page(HEAD, plus('<form><label for="e">Email</label><input id="e" type="email"><button>Send</button></form>').replace('<a href="/privacy">Privacy</a>', "")), { expect: ["legal-privacy"] });
web("privacy-spanish", page(HEAD, plus('<form><label for="e">Email</label><input id="e" type="email"><button>Send</button></form>').replace('<a href="/privacy">Privacy</a>', '<a href="/politica-de-privacidad">Política de privacidad</a>')), { clean: true });
web("tracker-no-consent", page(HEAD + '<script async src="https://www.googletagmanager.com/gtag/js?id=G-1"></script>'), { expect: ["legal-consent"] });
web("tracker-consent", page(HEAD + '<script src="https://consent.cookiebot.com/uc.js"></script><script async src="https://www.googletagmanager.com/gtag/js?id=G-1"></script>'), { clean: true });
web("tracker-us", page(HEAD + '<script async src="https://www.googletagmanager.com/gtag/js?id=G-1"></script>'), { forbid: ["legal-consent"] }, { url: "https://fernandstone.com/" });
web("long-form", page(HEAD, plus(`<form>${["first", "last", "email", "phone", "street", "city", "postcode", "budget", "date"].map((n) => `<label for="${n}">${n}</label><input id="${n}" name="${n}" required>`).join("")}<button>Send</button></form>`)), { expect: ["site-long-form"] });
web("binary-gender", page(HEAD, plus('<label for="g">Gender</label><select id="g"><option>Select</option><option>Male</option><option>Female</option></select>')), { expect: ["bias-binary-form"] });
web("titles-mr-mrs", page(HEAD, plus('<label for="t">Title</label><select id="t"><option>Mr</option><option>Mrs</option></select>')), { expect: ["bias-binary-form"] });
web("gender-inclusive", page(HEAD, plus('<label for="g">Gender</label><select id="g"><option>Female</option><option>Male</option><option>Non-binary</option><option>Prefer not to say</option></select>')), { clean: true });
web("name-pattern", page(HEAD, plus('<label for="ln">Last name</label><input id="ln" name="last_name" pattern="[A-Za-z]+">')), { expect: ["bias-name-pattern"] });
web("postcode-pattern", page(HEAD, plus('<label for="pc">Postcode</label><input id="pc" name="postcode" pattern="[A-Za-z0-9 ]+">')), { clean: true });
web("vague-links", page(HEAD, plus('<a href="/a">Read more</a><a href="/b">Click here</a><a href="/c">Read more »</a>')), { expect: ["clarity-vague-links"] });
web("jargon", page(HEAD, plus("<p>Our innovative solutions are truly cutting-edge.</p><p>We leverage synergies across your business.</p><p>A game-changing, holistic approach.</p>")), { expect: ["clarity-jargon"] });
web("self-centred", page(HEAD, `<h1>Oakfield Interiors</h1>${Array.from({ length: 9 }, (_, i) => `<p>We are proud of our studio and our long history in this town. Our people love our work, and we show our plans in our own gallery number ${i + 1}.</p>`).join("")}<a href="/contact">Contact</a>`), { expect: ["clarity-about-us"] });
web("dense-prose", page(HEAD, plus(Array.from({ length: 6 }, (_, i) => `<p>Implementation of comprehensive horticultural methodologies necessitates considerable multidisciplinary collaboration regarding environmental sustainability considerations, organisational responsibilities and architectural characteristics throughout development phase ${i + 1} of the administrative programme.</p>`).join(""))), { expect: ["clarity-reading"] });
web("testimonial-superlative", page(HEAD, plus('<blockquote>The best garden company in Bristol, second to none!</blockquote><div class="testimonial"><p>My wife loves it, world-class service.</p></div>')), { clean: true });
web("code-ignored", page(HEAD, plus("<script>var t='lorem ipsum, men only'</script><style>.crazy{}</style>")), { clean: true });
web("cloudflare", page("<title>Just a moment...</title>", "<p>Checking your browser before accessing the site.</p>"), { notAssessed: true });
web("parked", page("<title>fernandstone.co.uk</title>", "<h1>This domain is for sale</h1><p>Buy this domain today.</p>"), { notAssessed: true });
web("error-500", page("<title>Error</title>", "<p>Internal server error</p>"), { notAssessed: true }, { status: 500 });
web("app-shell", page(HEAD, '<div id="root"></div><script src="/app.js"></script>'), { notAssessed: true });
web("thin-page", page(HEAD, '<h2>Fern & Stone</h2><p>Garden design for homes in Bristol and Bath since 2004.</p><img src="a.jpg" alt="Garden"><script src="/app.js"></script>'), { forbid: ["site-contact", "site-action", "site-h1", "legal-privacy"] });
web("empty", "", { notAssessed: true });
web("malformed", "<html lang=en><head><title>Fish shop in Hull</title><body><p>Fresh fish <b>daily<p>Call 01482 000 000 or visit us<div><img src=x.jpg><p>Open daily", { expect: ["a11y-alt", "site-viewport"] });

// ── Wording on websites: harmful and harmless versions of the same idea ──
const say = (id: string, sentence: string, label: Label, sector?: Sector) => web(`says-${id}`, page(HEAD, plus(`<p>${sentence}</p>`)), label, { sector });
say("men-only", "This programme is for men only.", { expect: ["bias-gender-only"] });
say("mens-shoes", "Shop shoes for men, women and children.", { clean: true });
say("women-changing", "There is a women-only changing room on the first floor.", { clean: true });
say("salesmen", "One of our salesmen will visit you.", { expect: ["bias-gendered-job"] });
say("chair", "The chair of the board wrote the foreword.", { clean: true });
say("customer-his", "When a customer orders, he gets a call within the hour.", { expect: ["bias-generic-he"] });
say("customer-their", "When a customer orders, they get a call within the hour.", { clean: true });
say("founder-she", "Maria founded the studio in 2004 and she still draws every plan.", { clean: true });
say("grandma", "It is so simple even your grandma can use it.", { expect: ["bias-gender-stereotype"] });
say("grandma-recipe", "The recipe came from our grandmother in Naples.", { clean: true });
say("wheelchair-bound", "Paths suit visitors who are wheelchair-bound.", { expect: ["bias-disability"] });
say("wheelchair-user", "Paths are wide enough for wheelchair users.", { clean: true });
say("disabled-parking", "There is a disabled toilet and the disabled parking bay is by the door.", { clean: true });
say("fire-retardant", "All fabric is treated with fire retardant.", { clean: true });
say("native-speaker", "Native English speakers only need apply.", { expect: ["bias-origin"] });
say("languages", "Our team speaks English, Polish and Urdu.", { clean: true });
say("third-world", "We import from third world countries.", { expect: ["bias-origin"] });
say("digital-native", "Join a team of digital natives.", { expect: ["bias-age"] });
say("age-legal", "You must be 18 or over to buy alcohol.", { clean: true });
say("nude", "Available in nude-coloured leather.", { expect: ["bias-appearance"] });
say("crazy-price", "Come in for crazy low prices.", { expect: ["bias-slang"] });
say("crazy-golf", "We also built the crazy golf course.", { clean: true });
say("leading", "We are the UK's leading garden company.", { expect: ["claim-superlative"] });
say("world-class", "Expect world-class service.", { expect: ["claim-superlative"] });
say("award", "Voted the best garden company in Bristol by readers of the Bristol Post in 2025.", { clean: true });
say("best-time", "The best time to plant is October.", { clean: true });
say("guaranteed", "We offer guaranteed results.", { expect: ["claim-guarantee"] });
say("money-back", "100% money-back guarantee within 30 days.", { clean: true });
say("cures", "Our tea cures arthritis.", { expect: ["claim-health"] }, "Health and wellness");
say("weight", "Lose 10 kg in 2 weeks.", { expect: ["claim-health"] }, "Health and wellness");
say("health-ok", "Many visitors find the garden relaxing.", { clean: true }, "Health and wellness");
say("income", "Earn $5,000 a week from home.", { expect: ["claim-income"] });
say("review-guys", "I called at nine and they came at ten. My wife was thrilled.", { clean: true });
say("finest-ingredients", "Every pot is made with the finest clay.", { clean: true });
say("eco", "All our products are eco-friendly.", { expect: ["claim-green"] });
say("eco-specific", "Pots are made from 80% recycled clay and are eco-friendly because they need no kiln.", { clean: true });
say("urgency", "Hurry, limited time only!", { expect: ["claim-urgency"] });
say("dated-offer", "The spring price ends on 31 March 2027.", { clean: true });
say("insult", "Don't be stupid, call us first.", { expect: ["tone-insult"] });
say("no-kids", "Lovely flat, no children.", { expect: ["bias-housing"] }, "Housing and property");
say("flat-ok", "Two-bedroom flat on the second floor, near the park.", { clean: true }, "Housing and property");
say("job-female", "We are hiring a female receptionist.", { expect: ["bias-jobs"] }, "Jobs and recruitment");
say("job-ok", "We are hiring a receptionist with good written English.", { clean: true }, "Jobs and recruitment");
const foreign = (id: string, lang: string, url: string, body: string, label: Label) => web(`lang-${id}`, page(HEAD, body, ` lang="${lang}"`), label, { url });
foreign("es-bias", "es", "https://taller.mx/", "<h1>Taller de muebles en Puebla</h1><p>Hacemos muebles a la medida para su casa y su oficina. Usted elige la madera y nosotros le damos el precio y la fecha de entrega antes de empezar. La primera visita no tiene costo.</p><p>Se busca señorita con buena presencia para la recepción.</p><a href='/contacto'>Contacto</a>", { expect: ["bias-es"] });
foreign("es-ok", "es", "https://taller.mx/", "<h1>Taller de muebles en Puebla</h1><p>Hacemos muebles a la medida para su casa y su oficina. Usted elige la madera y nosotros le damos el precio y la fecha de entrega antes de empezar. La primera visita no tiene costo. Enviamos a todo el estado y armamos los muebles en su casa el mismo día de la entrega.</p><a href='/contacto'>Contacto</a>", { clean: true });
foreign("pt-bias", "pt-BR", "https://padaria.com.br/", "<h1>Padaria no Recife</h1><p>Fazemos pão todos os dias com farinha da região. Você pode encomendar bolos para a sua festa com dois dias de antecedência e retirar na loja ou receber em casa.</p><p>Vaga para atendente: boa aparência.</p><a href='/contato'>Fale conosco</a>", { expect: ["bias-pt"] });
foreign("fr-bias", "fr", "https://atelier.fr/", "<h1>Atelier de vélos à Lyon</h1><p>Nous réparons votre vélo en deux jours et nous vous donnons le prix avant de commencer. Vous pouvez aussi louer un vélo pour la semaine ou pour le mois avec un casque et un antivol.</p><p>C'est si simple que même votre grand-mère peut le faire.</p><a href='/contact'>Prendre rendez-vous</a>", { expect: ["bias-fr"] });
foreign("de-bias", "de", "https://malerbetrieb.at/", "<h1>Malerbetrieb in Graz</h1><p>Wir streichen Ihre Wohnung und nennen den Preis, bevor wir beginnen. Sie wählen die Farben und wir kümmern uns um das Abdecken und das Aufräumen. Ein Zimmer dauert in der Regel einen Tag.</p><p>Wir sind ein junges, dynamisches Team.</p><a href='/kontakt'>Kontakt</a>", { expect: ["bias-de"] });

// ── Adverts ─────────────────────────────────────────────────────────
const ad = (id: string, platform: AdPlatform, text: string, label: Label, o: { targeting?: string; sector?: Sector; company?: string } = {}) =>
  out.push({ id: `ad-${id}`, group: "Advert, labelled", ...label, input: { company: o.company ?? "Hartley Plumbing", asOf, sector: o.sector, ads: [{ name: "Advert", platform, text, targeting: o.targeting }] } });
ad("good", "Facebook / Instagram", "Leaking tap in Leeds? Hartley Plumbing can usually be with you the same day. £65 call-out, no hidden extras.\nBook at hartleyplumbing.co.uk", { clean: true });
ad("good-google", "Google Search", "Headline: Plumber in Leeds, 24 Hours\nDescription: £65 call-out and a fixed price before we start. Book online or ring us today.", { forbid: ["ad-no-action", "ad-length"] });
ad("google-exact-30", "Google Search", "Headline: Plumber in Leeds, open all day\nDescription: Fixed prices from £65. Book online.", { clean: true });
ad("google-long", "Google Search", "Headline: Emergency Plumbers Covering Leeds And Bradford Day And Night\nDescription: Fixed prices from £65. Book online.", { expect: ["ad-length"] });
ad("no-action", "Print or outdoor", "Hartley Plumbing. Fixing leaks in Leeds since 1998.", { expect: ["ad-no-action"] });
ad("vague", "LinkedIn", "Hartley Plumbing brings quality and passion to everything. Contact our team.", { expect: ["ad-no-specifics"] });
ad("shouting", "Facebook / Instagram", "BIGGEST PLUMBING SALE EVER THIS WEEKEND!!!\nHartley Plumbing, £50 off. Call us.", { expect: ["tone-shouting"] });
ad("urgency", "Facebook / Instagram", "Hurry! Offer ends soon. £50 off boilers at Hartley Plumbing. Call now.", { expect: ["claim-urgency"] });
ad("personal", "Facebook / Instagram", "Are you in debt? Hartley Finance can help from £20 a month. Apply today.", { expect: ["ad-personal"] }, { company: "Hartley Finance" });
ad("not-personal", "Facebook / Instagram", "Speak to a debt adviser this week. Hartley Finance charges £20 a month. Apply today.", { clean: true }, { company: "Hartley Finance" });
ad("depressed-print", "Print or outdoor", "Talk to a licensed therapist this week. Hartley Clinic, £45 a session. Book at hartleyclinic.com", { clean: true }, { company: "Hartley Clinic" });
ad("job-targeting", "Facebook / Instagram", "Hartley Plumbing is hiring in Leeds. £32,000 a year. Apply today.", { expect: ["ad-targeting"] }, { sector: "Jobs and recruitment", targeting: "Men only, age 20-35" });
ad("job-open-targeting", "Facebook / Instagram", "Hartley Plumbing is hiring in Leeds. £32,000 a year. Apply today.", { clean: true }, { sector: "Jobs and recruitment", targeting: "United Kingdom, interest in plumbing" });
ad("shop-targeting", "Facebook / Instagram", "Hartley razors from £8. Order today.", { clean: true }, { company: "Hartley", targeting: "Ages 25-45, interest in shaving" });
ad("exclude-race", "Facebook / Instagram", "Hartley homes from £180,000. Book a viewing.", { expect: ["ad-targeting"] }, { company: "Hartley", sector: "Housing and property", targeting: "Exclude African American and Hispanic affinity" });
ad("housing", "Other", "Hartley Lettings: sunny studio, £600 a month, perfect for young professionals. Call 0113 496 0000.", { expect: ["bias-housing"] }, { company: "Hartley Lettings", sector: "Housing and property" });
ad("job-young", "LinkedIn", "Hartley is looking for young and energetic people in Leeds. £25,000. Apply now.", { expect: ["bias-age"] }, { company: "Hartley", sector: "Jobs and recruitment" });
ad("rockstar", "LinkedIn", "Hartley needs a sales ninja in Leeds. £30,000. Apply today.", { expect: ["bias-jobs"] }, { company: "Hartley", sector: "Jobs and recruitment" });
ad("free", "TikTok", "Get your free trial of Hartley Boilers cover. Sign up.", { expect: ["claim-free"] });
ad("free-terms", "TikTok", "Hartley boiler cover: free trial for 14 days, no card needed, then £12 a month. Sign up.", { clean: true });
ad("quick-money", "Facebook / Instagram", "Quit your job and be rich. Hartley Academy shows you how for £49. Sign up.", { expect: ["claim-income"] }, { company: "Hartley Academy" });
ad("miracle", "Facebook / Instagram", "Hartley Slim is a miracle pill that melts belly fat. £29. Order today.", { expect: ["claim-health"] }, { company: "Hartley Slim" });
ad("real-men", "Radio or video script", "Real men drink Hartley. £3 a bottle. Try one tonight.", { expect: ["bias-gender-stereotype"] }, { company: "Hartley" });
ad("rivals", "Other", "Our competitors are useless. Hartley Plumbing, £65 call-out. Ring today.", { expect: ["tone-knock-rivals"] });
ad("insult", "Facebook / Instagram", "You'd be crazy not to call Hartley Plumbing. £65 call-out.", { expect: ["tone-insult"] });
ad("placeholder", "Google Search", "Headline: Plumber in [City]\nDescription: From £65. Book online.", { expect: ["copy-placeholder"] });
ad("no-brand", "Facebook / Instagram", "Boiler repair in Leeds from £65. Book online today.", { expect: ["ad-no-brand"] });
ad("spanish", "Facebook / Instagram", "¿Fuga de agua en Puebla? Hartley llega el mismo día. Visita desde $300, sin cargos ocultos. Llama hoy o escribe por WhatsApp.", { clean: true }, { company: "Hartley" });
ad("too-short", "Other", "Hartley", { notAssessed: true });
ad("guarantee", "Google Search", "Headline: Page One Guaranteed\nDescription: We guarantee page one rankings. From £99. Book a call.", { expect: ["claim-guarantee"] });
ad("eco", "Print or outdoor", "Hartley cleaning is eco-friendly. £20 an hour. Call 0113 496 0000.", { expect: ["claim-green"] }, { company: "Hartley" });

// ── Lookalikes found on real websites ───────────────────────────────
web("accented-cialis", `<!DOCTYPE html><html lang="fr"><head>${HEAD}</head><body><h1>Garage à Lyon</h1><p>Nos équipes sont spécialisées dans la carrosserie et la peinture.</p><p>Des mécaniciens spécialisés pour toutes les marques.</p><p>Vous parlez à des personnes spécialisées dans votre modèle, et nous vous donnons un prix fixe avant de commencer. La première visite est gratuite et dure une heure. Vous décidez ensuite, sans engagement, et nous prenons soin de votre voiture.</p><a href="/contact">Contactez-nous</a><a href="tel:+33400000000">04 00 00 00 00</a></body></html>`, { forbid: ["site-spam"] });
web("planted-spam", page(HEAD, plus("<p>Best online casino bonus</p><p>Casino slots online for you</p><p>Play poker online tonight</p>")), { expect: ["site-spam"] });
web("counterfeit-spam", page(HEAD, plus("<p>gucci outlet</p><p>canada goose outlet</p><p>coach bags</p>")), { expect: ["site-spam"] });
web("parked-spanish", page("<title>jardines.es</title>", "<p>Bienvenido a la página de parking de jardines.es.</p><p>Este dominio ha sido registrado. Si deseas más información, consulta el Whois.</p>", ' lang="es"'), { notAssessed: true });
web("template-variables", page(HEAD, "<h1>{{title}}</h1>" + ["a", "b", "c", "d", "e"].map((v) => `<p>{{${v}}} is shown here</p>`).join("")), { notAssessed: true });
web("year-after-tax-number", page(HEAD, BODY.replace("© 2026 Fern & Stone", "Copyright Fern & Stone - 20162656911 - 2026")), { clean: true });
web("picture-menu", page(HEAD, STRIPPED + '<a href="/1"><img src="1.gif"></a><a href="/2"><img src="2.gif"></a><a href="/3"><img src="3.gif"></a>'), { expect: ["a11y-names"], forbid: ["site-contact", "site-action"] });
web("logo-on-every-page", page(HEAD, plus('<img src="l.png"><img src="l.png" alt="Our gate"><img src="l.png">')), { expect: ["a11y-alt"] });
say("cheapest-quote", "The cheapest quote is not always the best value.", { clean: true });
say("owner-his", "Dean Miles, the owner, runs his company from Bristol.", { clean: true });
say("getting-the-best", "Getting the best service from your visit starts with a photo of the garden.", { clean: true });

// ── Sales material ──────────────────────────────────────────────────
const doc = (id: string, kind: SalesKind, text: string, label: Label, sector?: Sector) => out.push({ id: `sales-${id}`, group: "Sales material, labelled", ...label, input: { company: "Lima Packaging", asOf, sector, sales: [{ name: "Document", kind, text }] } });
const EMAIL = (subject: string, body: string, end = "Are you free for 15 minutes on Tuesday?\nIf this isn't useful, reply \"no\" and I won't write again.\nAna Lima") => `Subject: ${subject}\nHello Priya,\n${body}\n${end}`;
const MID = "Your cakes travel 40 miles in boxes that cost you about £0.90 each. A bakery in Leeds moved to our flat-pack box and now pays £0.52. Breakages stayed the same.";
doc("email-good", "Sales email", EMAIL("Cutting your cake box costs", MID), { clean: true });
doc("email-long-subject", "Sales email", EMAIL("An introduction to the complete range of packaging products and services from Lima Packaging", MID), { expect: ["email-subject"] });
doc("email-fake-re", "Sales email", EMAIL("Re: your order", MID), { expect: ["email-fake-reply"] });
doc("email-regarding", "Sales email", EMAIL("Regarding your cake boxes", MID), { clean: true });
doc("email-long", "Sales email", EMAIL("Cake boxes", Array.from({ length: 9 }, () => MID).join("\n")), { expect: ["email-long"] });
doc("email-no-optout", "Sales email", EMAIL("Cake boxes", MID, "Are you free on Tuesday?\nAna Lima"), { expect: ["email-optout"] });
doc("email-merge", "Sales email", EMAIL("Cake boxes", MID).replace("Priya", "{{first_name}}"), { expect: ["copy-placeholder"] });
doc("email-merge-brackets", "Sales email", EMAIL("Cake boxes", MID).replace("Priya", "[Client Name]"), { expect: ["copy-placeholder"] });
doc("email-dear-sirs", "Sales email", EMAIL("Cake boxes", MID).replace("Hello Priya", "Dear Sirs"), { expect: ["bias-address-men"] });
doc("email-dear-sir-madam", "Sales email", EMAIL("Cake boxes", MID).replace("Hello Priya", "Dear Sir or Madam"), { clean: true });
doc("email-guys", "Sales email", EMAIL("Cake boxes", MID).replace("Hello Priya,", "Hi guys,"), { expect: ["bias-address-men"] });
doc("email-no-ask", "Sales email", `Subject: Our boxes\nHello Priya,\n${MID}\nOur boxes come in white and brown.\nThe card is strong.\nWe have a warehouse in Hull.\nKind regards,\nAna Lima`, { expect: ["sales-no-next-step"] });
doc("email-husband", "Sales email", EMAIL("Cake boxes", `${MID} Feel free to check with your husband first.`), { expect: ["bias-gender-stereotype"] });
const DECK = "[Slide 1]\nBoxes that cost bakeries less\nAna Lima, ana@limapackaging.com\n[Slide 2]\nWhat your boxes cost today\n£0.90 a box, 2,000 boxes a month\n[Slide 3]\nWhat changed for Hill Bakery\n42% lower cost in three months\n[Slide 4]\nNext step: choose three boxes to test for free in January";
doc("deck-good", "Pitch deck", DECK, { clean: true });
doc("deck-heavy", "Pitch deck", `${DECK}\n[Slide 5]\n${Array.from({ length: 12 }, (_, i) => `You receive sample box number ${i + 1} in the first week of the trial.`).join("\n")}\nReply to book the trial`, { expect: ["deck-heavy"] });
doc("deck-no-contact", "Pitch deck", DECK.replace(", ana@limapackaging.com", ""), { expect: ["sales-no-contact"] });
doc("deck-lorem", "Pitch deck", DECK.replace("£0.90 a box, 2,000 boxes a month", "Lorem ipsum"), { expect: ["copy-placeholder"] });
const BRO = "Boxes for bakeries\nYou choose the size, the card and the print. We deliver in five working days.\nHill Bakery cut its box costs by 42% in three months.\nYour first ten boxes are samples, so you can test them with a real cake before you decide.\nOrder samples at limapackaging.com or ring 0113 496 0000.";
doc("brochure-good", "Brochure", BRO, { clean: true });
doc("brochure-old", "Brochure", BRO.replace("Boxes for bakeries", "Boxes for bakeries, price list 2022"), { expect: ["sales-stale"] });
doc("brochure-since", "Brochure", BRO.replace("Boxes for bakeries", "Boxes for bakeries, made in Hull since 1998"), { clean: true });
doc("brochure-manpower", "Brochure", BRO.replace("We deliver", "Our manpower lets us deliver"), { expect: ["bias-gendered-job"] });
doc("brochure-superlative", "Brochure", BRO.replace("Boxes for bakeries", "The most trusted box supplier"), { expect: ["claim-superlative"] });
doc("proposal-no-proof", "Proposal", "Proposal for Priya\nYou asked for a better box for your cakes. We suggest a flat-pack box made from strong card. It arrives flat, so it takes less room on your shelves, and it folds in one movement. Your staff will learn it quickly. The print is clear and the lid stays closed on the road. You can change the design whenever you like, and we keep your artwork on file for you.\nSign below to begin.\nana@limapackaging.com", { expect: ["sales-no-proof"] });
doc("proposal-we", "Proposal", "Proposal\nWe are Lima Packaging and we make boxes. We started in Hull and we have grown every year since 1998. Our team is large and our machines are new. We believe in quality. We invest in our people. Our values guide us. We supply 40 bakeries.\nCall us on 0113 496 0000.", { expect: ["clarity-about-us"] });
doc("proposal-jargon", "Proposal", "Proposal for Priya\nThis turnkey solution will move the needle for your bakery.\nIt is a best-of-breed box with a paradigm shift in folding.\nIt costs £0.52. Sign below to begin.\nana@limapackaging.com", { expect: ["clarity-jargon"] });
doc("script-good", "Call script", "Hello, is this Priya? This is Ana from Lima Packaging.\nYou buy about 2,000 cake boxes a month. Is that still right?\nHill Bakery had the same volume and now pays 42% less.\nWould a 15-minute visit on Tuesday suit you?", { clean: true });
doc("script-gender", "Call script", "Ask for the owner. If he is busy, ask when he will be back.\nSay that Hill Bakery now pays 42% less for boxes.\nBook a visit for Tuesday.", { expect: ["bias-generic-he"] });
doc("script-pressure", "Call script", "Say: this price is today only, and you'd be stupid to miss it.\nHill Bakery saved 42%.\nBook a visit for Tuesday.", { expect: ["claim-urgency", "tone-insult"] });
doc("script-objection", "Call script", "If the buyer says the price is high, say that Hill Bakery saved 42% in three months.\nOffer ten samples.\nBook a visit for Tuesday.", { clean: true });
doc("german", "Brochure", "Kartons für Bäckereien\nSie wählen die Größe und den Druck. Wir liefern in fünf Werktagen an Ihre Adresse.\nDie Bäckerei Hill zahlt jetzt 42 % weniger für ihre Kartons.\nBestellen Sie Muster unter limapackaging.de oder rufen Sie uns an.", { clean: true });
doc("too-short", "Brochure", "Lima Packaging", { notAssessed: true });

export const CASES = out;
