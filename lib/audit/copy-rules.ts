// Wording rules. Each one runs sentence by sentence, never across a testimonial
// or quotation, and reports the exact sentence it matched.
//
// Adding a rule: give it a pattern, an `unless` for the harmless lookalikes, a
// reason in terms of lost clients, a fix, and tests for both sides.

import type { Confidence, Dimension, Effort, Material, RawFinding, Sector, Severity, TextBlock } from "./types";
import { clip } from "./html";
import { wholeWords } from "./language";

type CopyRule = {
  id: string;
  lang?: string; // default en
  on?: Material[];
  sector?: Sector[];
  dimension: Dimension;
  severity: Severity;
  confidence: Confidence;
  pattern: RegExp;
  unless?: RegExp;
  title: string;
  impact: string;
  fix: string;
  example?: string;
  authorities?: string[];
  effort?: Effort;
};

const ROLE = "(?:user|customer|client|buyer|owner|manager|director|boss|ceo|founder|engineer|developer|doctor|patient|employee|candidate|applicant|driver|traveller|traveler|investor|homeowner|student|contractor|accountant|professional|executive|entrepreneur|leader)";

const RULES: CopyRule[] = [
  // ── Bias and inclusion ──────────────────────────────────────────────
  {
    id: "bias-gender-only", dimension: "Bias and inclusion", severity: "high", confidence: "probable",
    pattern: /\b(?:men|man|women|woman|males?|females?|ladies|gentlemen|gents|girls|boys)[\s-]only\b|\bonly (?:for )?(?:men|women|males|females|ladies|girls|boys)\b|\bno (?:women|men|girls)\b(?! (?:is|was|are|should|has))/i,
    unless: /\b(?:changing|locker|restroom|toilet|dorm|shelter|refuge|prayer|hammam|sauna|swim(?:ming)?|gym|class(?:es)?|hostel|race|tournament|league|not (?:only|just))\b|only (?:for )?(?:men|women) (?:who|with)/i,
    title: "The offer is closed to a whole gender",
    impact: "Everyone outside the named group reads this as “not for you” and leaves. Unless there is a lawful reason for the restriction, it is also the kind of sentence a regulator or journalist quotes.",
    fix: "Describe the need the offer meets instead of who may buy it. If a single-sex service is lawful and intended, say why in the same sentence.",
    example: "Before: “Men only.”  After: “Built for close, daily shaving.”",
    authorities: ["equality"], effort: "Under an hour",
  },
  {
    id: "bias-gendered-job", dimension: "Bias and inclusion", severity: "medium", confidence: "probable",
    pattern: /\b(?:salesm[ae]n|saleswom[ae]n|businessm[ae]n|foreman|foremen|chairman|middlem[ae]n|handym[ae]n|tradesm[ae]n|craftsm[ae]n|workm[ae]n|repairm[ae]n|repairman|delivery ?m[ae]n|cameram[ae]n|draftsm[ae]n|draughtsm[ae]n|spokesm[ae]n|cleaning lady|cleaning ladies|waitress(?:es)?|stewardess(?:es)?|right[- ]hand man|man[- ]hours?|manpower|workmanlike)\b/i,
    unless: /\b(?:Craftsman (?:style|home|bungalow|tools)|and (?:sales|business|trades|crafts)wom[ae]n|or (?:sales|business|trades|crafts)wom[ae]n)\b|\b(?:Handyman|Craftsman|Tradesman|Workman|Chairman) [A-Z]|(?:[A-Z]\w+ )(?:Handyman|Craftsmen|Tradesmen)\b/,
    title: "Job titles and effort described as male or female",
    impact: "Buyers and applicants who do not match the word have to translate it before they can picture themselves working with you. It also dates the company.",
    fix: "Use the neutral name for the role or the effort.",
    example: "salesman → sales adviser; tradesmen → tradespeople; manpower → staff; man-hours → hours of work; chairman → chair",
    effort: "Under an hour",
  },
  {
    id: "bias-generic-he", dimension: "Bias and inclusion", severity: "medium", confidence: "probable",
    pattern: new RegExp(`\\b(?:the|a|an|each|every|any|your)\\s+(?:\\w+\\s+)?${ROLE}\\b[^.!?]{0,60}\\b(?:he|his|him|himself|she|her|herself)\\b`, "i"),
    unless: /\b(?:dealing with|recommend\w*|he or she|his or her|him or her|he\/she|his\/her|she\/he|s\/he)\b|[A-Z][\w.]+, (?:the|our|an?) /,
    title: "A generic customer or employee is assumed to be one gender",
    impact: "Half your readers are told, quietly, that you pictured someone else. In sales material that lands with the person you are trying to persuade.",
    fix: "Write to the reader as “you”, or use “they”.",
    example: "Before: “When the customer places his order…”  After: “When you place your order…”",
    effort: "Under an hour",
  },
  {
    id: "bias-gender-stereotype", dimension: "Bias and inclusion", severity: "high", confidence: "confirmed",
    pattern: /\b(?:man up|like a girl|(?:your|the) (?:wife|husband|missus|hubby) (?:will|would|won['’]t|can|says?|does|doesn['’]t|wants?|loves?|hates?|approves?)|wife[- ]approved|ask your husband|(?:check|speak|talk|clear it) with your (?:husband|wife)|the little lady|so easy (?:that )?(?:even )?(?:your |a )?(?:mum|mom|mother|grandma|grandmother|granny|wife|woman|girl)|even (?:your |a )?(?:mum|mom|mother|grandma|grandmother|granny|wife|woman|girl) (?:can|could)|fairer sex|weaker sex|real men\b|not for (?:girls|women|sissies)|busy (?:moms|mums|housewives)|every (?:housewife|mum|mom))\b/i,
    title: "Relies on a gender or age stereotype",
    impact: "The joke works only for readers who share the assumption. The people it is about are often the ones who decide or pay, and they rarely complain. They just go elsewhere.",
    fix: "Say what the product does well and let any reader take the role.",
    example: "Before: “So easy your grandmother could use it.”  After: “Set up in three steps, no manual needed.”",
    authorities: ["ucpd"], effort: "Under an hour",
  },
  {
    id: "bias-address-men", on: ["ad", "sales"], dimension: "Bias and inclusion", severity: "medium", confidence: "confirmed",
    pattern: /\b(?:dear sirs?\b(?! ?(?:\/|or|and) ?madam)|^gentlemen[,:]|(?:hey|hi|hello|thanks|thank you) guys\b|you guys\b)/i,
    title: "Greets the reader as a man",
    impact: "The first line decides whether the message is read. A greeting that misses the reader tells them it is a mass mailing.",
    fix: "Use the person’s name, their team, or a plain “Hello”.",
    example: "Dear Sirs → Hello, or Dear Acme purchasing team",
    effort: "Under an hour",
  },
  {
    id: "bias-age", dimension: "Bias and inclusion", severity: "high", confidence: "confirmed",
    pattern: /\b(?:digital natives?|young (?:and|,) (?:energetic|dynamic|hungry|motivated|vibrant|ambitious)|(?:young|youthful) (?:team ?members?|applicants?|candidates?|salespe\w+|staff|professionals? (?:only|wanted|preferred))|recent graduates only|(?:under|below) (?:3\d|4\d)s? only|aged? (?:1\d|2\d) ?(?:-|–|to) ?(?:2\d|3\d|4\d) only|no one over \d\d|over[- ]the[- ]hill|too old (?:to|for)|old people (?:can['’]t|don['’]t|struggle)|(?:elderly|seniors?) (?:can['’]t|don['’]t understand|struggle with technology))\b/i,
    title: "Excludes or stereotypes people by age",
    impact: "Older buyers hold a large share of spending power, and older applicants are protected in job adverts. This sentence tells both groups to look elsewhere.",
    fix: "Name the skill, habit or need. Leave age out unless the law requires a minimum.",
    example: "Before: “We want young, energetic people.”  After: “You enjoy fast-paced, customer-facing work.”",
    authorities: ["adea", "eu-employment"], effort: "Under an hour",
  },
  {
    id: "bias-origin", dimension: "Bias and inclusion", severity: "high", confidence: "confirmed",
    pattern: /\b(?:native (?:english )?speakers? (?:only|required|preferred|wanted)|must be (?:a )?native (?:english )?speaker|(?:americans?|british|europeans?|whites?|citizens|locals|christians?|muslims?|hindus?) only|no (?:foreigners|immigrants|gypsies|muslims|arabs|indians|africans)|third[- ]world|(?:exotic|oriental) (?:people|girls|women|ladies|beaut(?:y|ies)|looks)|illegal (?:aliens?|immigrants?)|gypped|jew(?:ed)? (?:me|them|down)|uncivili[sz]ed|savages|primitive (?:people|tribes?|cultures?))\b/i,
    unless: /\blocals only (?:know|menu|price|discount)/i,
    title: "Excludes or labels people by origin or religion",
    impact: "It turns away whole communities, and the people around them. In job, housing and finance adverts it can be unlawful on its own.",
    fix: "State the actual requirement, such as fluency or right to work, and apply it to everyone.",
    example: "Before: “Native English speakers only.”  After: “Fluent written and spoken English.”",
    authorities: ["title-vii", "equality"], effort: "Under an hour",
  },
  {
    id: "bias-disability", dimension: "Bias and inclusion", severity: "high", confidence: "confirmed",
    pattern: /\b(?:wheelchair[- ]bound|confined to a wheelchair|handicapped (?:people|person|persons|customers|guests|users)|the (?:handicapped|disabled)\b(?! (?:toilet|parking|access|facilit|bay|badge|people|person|person['’]s|children|adults|customers|guests|visitors|veterans|community|student|athlete|list|button|state|field))|cripple[ds]?|retard(?:ed|s)?|spastic|mentally ill people|suffers? from (?:autism|down['’]?s? syndrome|a disability)|normal (?:people|customers|users) (?:and|vs|versus|or) (?:disabled|handicapped)|crazy people|psychos?|schizo|lame excuse|tone[- ]deaf|turn(?:ing|ed)? a blind eye|able[- ]bodied (?:only|men|people only|applicants))\b/i,
    unless: /\b(?:fire|flame|flame-|fire-) ?retard/i,
    title: "Wording that demeans or excludes disabled people",
    impact: "About one person in six worldwide lives with a significant disability (WHO), and they shop with family and friends. This wording tells all of them how they will be treated.",
    fix: "Name the access or the need plainly, and put the person first.",
    example: "wheelchair-bound → wheelchair user; the handicapped → disabled customers",
    authorities: ["ada", "equality"], effort: "Under an hour",
  },
  {
    id: "bias-slang", dimension: "Bias and inclusion", severity: "low", confidence: "confirmed",
    pattern: /\b(?:crazy (?:low|good|cheap|prices?|deals?|discounts?|savings?|fast)|insane(?:ly)? (?:low|good|cheap|prices?|deals?|discounts?|savings?|fast)|prices? (?:are|is) (?:crazy|insane)|psycho deals?|blacklist(?:ed|ing)?|whitelist(?:ed|ing)?|spirit animal|low man on the totem pole|open the kimono|pow[- ]?wow (?:with|about))\b/i,
    title: "Casual phrases that put some readers off",
    impact: "None of these will end a deal alone. They add friction with exactly the careful buyers who read everything.",
    fix: "Swap for the plain word.",
    example: "crazy low prices → our lowest prices this year; blacklist → blocklist",
    effort: "Under an hour",
  },
  {
    id: "bias-appearance", dimension: "Bias and inclusion", severity: "medium", confidence: "confirmed",
    pattern: /\b(?:nude|flesh)[- ]colou?red\b|\b(?:good[- ]looking|attractive) (?:staff|girls|women|ladies|hostess(?:es)?|receptionists?|sales\w*|applicants?|candidates?|waiters|servers)\b|\bnormal (?:hair|skin colou?r)\b|\bget rid of (?:your )?(?:ugly|fat|disgusting)\b|\b(?:beach|bikini)[- ]body ready\b/i,
    title: "Treats one kind of body or skin as the standard",
    impact: "Shoppers who do not match the standard conclude the product was not made for them.",
    fix: "Name the actual shade or result.",
    example: "nude-coloured → light beige, and list the other shades next to it",
    effort: "Under an hour",
  },
  {
    id: "bias-housing", sector: ["Housing and property"], dimension: "Bias and inclusion", severity: "critical", confidence: "confirmed",
    pattern: /\b(?:no (?:children|kids|families|section 8|dss|welfare|students or children)|adults only|(?:ideal|perfect|great|suitable|best) for (?:(?:a )?(?:young|single|mature|retired|christian|empty[- ]nest)\w* ?(?:professionals?|couples?|persons?|people|m[ae]n|wom[ae]n|famil\w+|nesters?)?)|christian (?:home|household|community|neighbou?rhood)|(?:exclusive|safe),? (?:white|christian) |professionals only|able[- ]bodied|must (?:speak english|have a job))\b/i,
    title: "Property advert states a preference about who may live there",
    impact: "It turns away qualified buyers and tenants. In the United States the statement itself can breach the Fair Housing Act, whether or not anyone is refused.",
    fix: "Describe the property and its surroundings, never the people you expect to live in it.",
    example: "Before: “Perfect for a young couple, no kids.”  After: “Two bedrooms, second floor, five minutes from the station.”",
    authorities: ["fha", "equality"], effort: "Under an hour",
  },
  {
    id: "bias-jobs", sector: ["Jobs and recruitment"], dimension: "Bias and inclusion", severity: "critical", confidence: "confirmed",
    pattern: /\b(?:(?:male|female) (?:candidates?|applicants?|staff|receptionists?|secretar\w+|drivers?|workers?|only|preferred)|(?:he|she) (?:will|must|should) (?:be|have)|must be (?:single|unmarried|childless|under \d\d|between \d\d and \d\d)|no (?:older|married|pregnant) (?:applicants|candidates|women)|(?:maximum|max\.?) age|age limit|rock ?star|ninja|work hard,? play hard|clean[- ]shaven|no gaps in (?:your )?(?:cv|resume|employment)|culture fit)\b/i,
    title: "Job advert filters people on something other than the job",
    impact: "Strong applicants who do not match the picture never apply, and each such sentence is evidence in a discrimination claim.",
    fix: "List what the person will do and the skills that prove they can do it.",
    example: "Before: “Female receptionist, max age 30.”  After: “Receptionist who is calm with visitors and accurate with bookings.”",
    authorities: ["title-vii", "adea", "eu-employment", "equality"], effort: "Under an hour",
  },
  // The same idea in other languages, limited to phrases that are clear on their own.
  {
    id: "bias-es", lang: "es", dimension: "Bias and inclusion", severity: "high", confidence: "confirmed",
    pattern: /(?:^|[^\p{L}])(?:buena presencia|excelente presencia|s[oó]lo (?:hombres|mujeres)|se (?:busca|solicita|necesita) (?:señorita|chica|chico)|sexo (?:femenino|masculino)|edad m[aá]xima|minusv[aá]lid[oa]s?|discapacitad[oa]s? mental(?:es)?|hasta tu abuela (?:puede|podr[ií]a)|sexo d[eé]bil)(?![\p{L}])/iu,
    title: "Frase que excluye por aspecto, género, edad o discapacidad (exclusionary wording in Spanish)",
    impact: "Readers who do not match the description leave, and in job adverts these phrases can be used as evidence of discrimination.",
    fix: "Describe the task and the skill. Leave out appearance, gender and age.",
    example: "“Se busca señorita con buena presencia” → “Buscamos una persona para recepción con buen trato al cliente”",
    authorities: ["eu-employment"], effort: "Under an hour",
  },
  {
    id: "bias-pt", lang: "pt", dimension: "Bias and inclusion", severity: "high", confidence: "confirmed",
    pattern: /(?:^|[^\p{L}])(?:boa apar[êe]ncia|(?:s[óo]|somente|apenas) (?:para )?(?:homens|mulheres)|sexo (?:feminino|masculino)|idade m[áa]xima|portador(?:es)? de defici[êe]ncia|deficiente mental|at[ée] (?:a )?sua (?:av[óo]|m[ãa]e) (?:consegue|conseguiria)|sexo fr[áa]gil|den[ei]grir|lista negra)(?![\p{L}])/iu,
    title: "Expressão que exclui ou estereotipa (exclusionary wording in Portuguese)",
    impact: "Readers who do not match the description leave, and in job adverts these phrases can be used as evidence of discrimination.",
    fix: "Describe the task, the skill or the product. Leave out appearance, gender and age.",
    example: "“Boa aparência” → “Bom atendimento ao público”; “portador de deficiência” → “pessoa com deficiência”",
    effort: "Under an hour",
  },
  {
    id: "bias-fr", lang: "fr", dimension: "Bias and inclusion", severity: "high", confidence: "confirmed",
    pattern: /(?:^|[^\p{L}])(?:bonne pr[ée]sentation exig[ée]e|(?:r[ée]serv[ée] aux|uniquement (?:pour )?(?:les )?) ?(?:hommes|femmes)|sexe faible|[âa]ge maximum|m[êe]me votre grand-m[èe]re|handicap[ée]s mentaux|jeune et dynamique)(?![\p{L}])/iu,
    title: "Formule qui exclut ou stéréotype (exclusionary wording in French)",
    impact: "Readers who do not match the description leave, and in job adverts these phrases can be used as evidence of discrimination.",
    fix: "Describe the task, the skill or the product. Leave out appearance, gender and age.",
    example: "“Jeune et dynamique” → “à l’aise avec le contact client”",
    authorities: ["eu-employment"], effort: "Under an hour",
  },
  {
    id: "bias-de", lang: "de", dimension: "Bias and inclusion", severity: "high", confidence: "confirmed",
    pattern: /(?:^|[^\p{L}])(?:nur (?:für )?(?:Männer|Frauen)|junges,? dynamisches Team|gepflegtes Äußeres|Muttersprachler (?:gesucht|erforderlich|Voraussetzung)|an den Rollstuhl gefesselt|schwache[sn]? Geschlecht|Höchstalter|kinderleicht für (?:Oma|Hausfrauen)|sogar (?:deine|Ihre) Oma)(?![\p{L}])/iu,
    title: "Formulierung, die ausschließt oder ein Klischee bedient (exclusionary wording in German)",
    impact: "Readers who do not match the description leave, and in job adverts these phrases can be used as evidence of discrimination.",
    fix: "Describe the task, the skill or the product. Leave out appearance, gender, origin and age.",
    example: "“Junges, dynamisches Team” → “Team mit kurzen Entscheidungswegen”; “Muttersprachler” → “sehr gute Deutschkenntnisse”",
    authorities: ["eu-employment"], effort: "Under an hour",
  },

  // ── Claims ──────────────────────────────────────────────────────────
  {
    id: "claim-superlative", dimension: "Trust and credibility", severity: "medium", confidence: "probable",
    pattern: /\b(?:(?:the|your|as|are|is) (?:(?:uk|us|usa|world|country|city|region|state|nation|area|industry|australia|canada|india|america|britain|ireland|london)['’]?s? )?(?:number one|no\. ?1|#1|most trusted|most reliable|most experienced|cheapest) \w+|(?:the|(?:uk|usa|world|country|city|region|state|nation|area|industry|australia|canada|india|america|britain|ireland|london)['’]s) (?:very )?(?:best|leading|number one|no\. ?1|#1|top|premier|largest|biggest) (?:\w+ ){0,3}?(?:company|companies|agency|agencies|provider|supplier|service|services|firm|team|specialists?|experts?|shop|store|restaurant|clinic|brand|solution|platform|software|product|manufacturer|choice|contractor|dealer|school|studio)|world[- ]class|best[- ]in[- ]class|second to none|unrivall?ed|unparalleled|unbeatable (?:quality|service|prices?))\b/i,
    unless: /\b(?:award|awarded|winner|voted|according to|ranked|rated|survey|source:|certified by|as seen in|one of the|some of|hir(?:e|ed|ing)|gett?ing the|possible|find the|choose the|finding the|choosing the|get the|make the|be the|to be|strive|aim|helps?|if you)\b|\bnot (?:always |necessarily )?(?:the|your)\b|cheapest (?:quote|option|price|bid)/i,
    title: "Superlative claims with nothing to back them up",
    impact: "Every competitor says the same thing, so the reader discounts it, and often the sentences around it. An objective claim such as “number one” also needs evidence behind it.",
    fix: "Replace each one with a fact the reader can check: a number, a named client, a rating with its source, a guarantee.",
    example: "Before: “The UK’s leading boiler company.”  After: “2,140 boilers fitted since 2011. Rated 4.8 on Trustpilot from 612 reviews.” (use your own figures)",
    authorities: ["ftc-substantiation", "ucpd"], effort: "A few hours",
  },
  {
    id: "claim-guarantee", dimension: "Legal and compliance", severity: "high", confidence: "probable",
    pattern: /\b(?:guaranteed (?:results?|returns?|profits?|income|success|rankings?|approval|savings|weight loss)|(?:results?|success|profits?|approval|returns?) (?:are |is )?(?:100% )?guaranteed|we guarantee (?:results|success|(?:you )?(?:will|a profit|more|page one|first page))|100% (?:guaranteed|risk[- ]free|safe|effective|success(?: rate)?)|(?:completely|totally|absolutely) risk[- ]free|risk[- ]free (?:investment|returns?)|never fails|cannot fail|can['’]t lose)\b/i,
    unless: /\b(?:not guaranteed|no guarantee|cannot (?:be )?guarantee|money[- ]back|or your money|refund|satisfaction|income supplement|minimum income)\b/i,
    title: "Promises a result no one can guarantee",
    impact: "Experienced buyers read an absolute promise as a warning sign. If one customer does not get the result, the sentence becomes their complaint.",
    fix: "Say what you control: the work, the timescale and what happens if it goes wrong.",
    example: "Before: “Guaranteed results.”  After: “If you are not happy after 30 days, we refund the full fee.” (only if you do)",
    authorities: ["ftc5", "ucpd", "dmcc"], effort: "A few hours",
  },
  {
    id: "claim-health", dimension: "Legal and compliance", severity: "critical", confidence: "probable",
    pattern: /\b(?:cures? (?:cancer|diabetes|arthritis|depression|anxiety|autism|covid|disease|any|all)|miracle (?:cure|pill|treatment|weight)|(?:reverses?|eliminates?) (?:diabetes|cancer|ageing|aging|arthritis|heart disease)|lose (?:up to )?\d+ ?(?:kg|kgs|kilos?|lbs?|pounds?|stone) in (?:just |only )?(?:\d+|one|two|a) (?:days?|weeks?|month)|melts? (?:away )?(?:belly )?fat|detox(?:es|ify|ifies)? your (?:body|liver|blood)|no side effects|doctors hate|clinically proven)\b/i,
    unless: /\b(?:does not cure|not intended to|no cure|cannot cure|published in|study of|trial of|randomi[sz]ed)\b/i,
    title: "Health claim that needs clinical evidence",
    impact: "Platforms remove adverts like this and regulators fine for them. Cautious patients, usually the best long-term clients, leave when they see one.",
    fix: "Remove the claim or cite the published study beside it. Describe the experience or the ingredient, not a cure.",
    example: "Before: “Cures arthritis.”  After: “A 45-minute massage. Many clients book it for stiff joints.”",
    authorities: ["ftc-substantiation", "ucpd"], effort: "A few hours",
  },
  {
    id: "claim-income", dimension: "Legal and compliance", severity: "critical", confidence: "confirmed",
    pattern: /\b(?:(?:earn|make) (?:up to )?[$£€]\s?\d[\d,.]*k? ?(?:a|per|every|each|\/) ?(?:day|week|month|hour)|get rich|passive income (?:guaranteed|fast|overnight)|quit your (?:day )?job|financial freedom (?:in|within) \d+|double your (?:money|investment|income)|be your own boss (?:and|today)|no experience (?:needed|required|necessary),? (?:earn|make))\b/i,
    unless: /\b(?:interest|saver|salary|wage)\b/i,
    title: "Earnings promise",
    impact: "These phrases are the signature of scams, so honest buyers stop reading. Regulators expect proof that typical customers earn what is promised.",
    fix: "Show typical results with the sample and the period, or remove the figure.",
    example: "Before: “Earn $5,000 a week.”  After: “Our median student landed two paying clients in the first six months (n = 84).” (use your own figures)",
    authorities: ["ftc5", "ftc-substantiation", "ucpd"], effort: "A few hours",
  },
  {
    id: "claim-green", dimension: "Legal and compliance", severity: "medium", confidence: "probable",
    pattern: /\b(?:eco[- ]?friendly|environmentally friendly|100% (?:green|natural|sustainable)|(?:carbon|climate)[- ]neutral|planet[- ]friendly|good for the planet|chemical[- ]free|non[- ]toxic|green (?:product|cleaning|energy) (?:solution|company))\b/i,
    unless: /\b(?:certified|FSC|Ecolabel|Energy Star|GOTS|B Corp|ISO 14001|because|made from \d+%|including|such as|using only|no \w+ (?:required|needed)|landfill)\b/i,
    title: "Vague environmental claim",
    impact: "Buyers who care about this are the ones most likely to ask “says who?”. Broad green claims without proof are now restricted in the EU and discouraged in the US.",
    fix: "Name the specific, checkable fact, or the certificate.",
    example: "eco-friendly packaging → packaging made from 90% recycled cardboard",
    authorities: ["ftc-green", "eu-green", "dmcc"], effort: "A few hours",
  },
  {
    id: "claim-urgency", dimension: "Trust and credibility", severity: "medium", confidence: "probable",
    pattern: /\b(?:act (?:now|fast)|(?:last|final) chance|hurry(?:,| up|!| while)|while (?:stocks?|supplies) lasts?|(?:only|just) (?:a few|\d+) (?:left|spots|places|seats) (?:left|remaining|available)?|(?:today|24 hours|48 hours) only|only today|limited time (?:only|offer)|offer (?:ends|expires) (?:soon|today|tonight|midnight)|don['’]t miss out(?! on)|before it['’]?s too late|selling fast)/i,
    title: "Pressure without a date or a reason",
    impact: "Urgency that never expires teaches returning visitors that nothing you say about time is true. A false deadline is an unfair commercial practice in the EU and the UK.",
    fix: "Give the real end date or the real stock figure. If there is none, delete the line.",
    example: "Before: “Limited time only!”  After: “Price held until Friday 14 March.”",
    authorities: ["ucpd", "dmcc", "ftc5"], effort: "Under an hour",
  },
  {
    id: "claim-free", on: ["ad", "sales"], dimension: "Legal and compliance", severity: "low", confidence: "probable",
    pattern: /\b(?:absolutely|totally|completely|100%) free\b|\bfree (?:gift|money|trial|iphone|bonus)\b/i,
    unless: /\b(?:no card|no credit card|terms|t&cs|conditions|when you|with (?:any|every|each)|cancel)\b/i,
    title: "“Free” offer without its conditions",
    impact: "Readers assume a catch and look for it. If they find one later, you lose the sale and the trust.",
    fix: "State the condition in the same line: what it costs later, how long it lasts, whether a card is needed.",
    example: "Free trial → 14 days free, no card needed, then £12 a month",
    authorities: ["ftc-free", "ucpd"], effort: "Under an hour",
  },
  {
    id: "tone-insult", dimension: "Trust and credibility", severity: "high", confidence: "confirmed",
    pattern: /\b(?:don['’]t be (?:stupid|an idiot|a fool|dumb|lazy)|(?:you['’]?d|you would) be (?:crazy|stupid|mad|an idiot|a fool|insane) (?:to|not)|are you (?:stupid|dumb|an idiot)|only (?:an idiot|idiots|a fool|fools|losers)|stop being (?:lazy|poor|fat|cheap)|losers? (?:wait|buy|don['’]t))\b/i,
    title: "Insults the reader",
    impact: "People do not buy from someone who has just called them foolish.",
    fix: "State the cost of doing nothing as a fact, without judging the reader.",
    example: "Before: “You’d be crazy not to.”  After: “Most firms our size recover the fee within a quarter.” (use your own figures)",
    effort: "Under an hour",
  },
  {
    id: "tone-knock-rivals", on: ["ad", "sales"], dimension: "Trust and credibility", severity: "medium", confidence: "confirmed",
    pattern: /\b(?:our competitors? (?:are|is|will|can['’]t|don['’]t|lie|rip)|unlike (?:those|the) (?:cowboys|scammers|crooks|other guys)|(?:other|rival) (?:companies|agencies|firms|providers) (?:lie|rip you off|are (?:terrible|useless|scams?|crooks|garbage|rubbish))|they['’]re all (?:scammers|crooks|liars))\b/i,
    title: "Attacks competitors instead of comparing",
    impact: "It invites the buyer to go and check, and it can expose you to a claim if you cannot prove it.",
    fix: "Compare one verifiable thing: price, response time, coverage, contract length.",
    example: "Before: “Our competitors are useless.”  After: “We answer within one working hour. Ask any provider for their figure.”",
    authorities: ["ucpd"], effort: "Under an hour",
  },

  // ── Clarity ─────────────────────────────────────────────────────────
  {
    id: "clarity-jargon", dimension: "Clarity of message", severity: "medium", confidence: "confirmed",
    pattern: /\b(?:synerg(?:ies|istic|i[sz]e)|paradigm shift|holistic (?:solutions?|approach)|end[- ]to[- ]end solutions?|cutting[- ]edge|state[- ]of[- ]the[- ]art|game[- ]chang(?:er|ing)|move the needle|low[- ]hanging fruit|best[- ]of[- ]breed|turnkey solutions?|value[- ]added|next[- ]generation solutions?|innovative solutions?|tailored solutions|bespoke solutions|leverag(?:e|ing) (?:our|the|your|synerg\w+|cutting)|mission[- ]critical|seamless(?:ly)? integrat\w+|empower(?:ing)? (?:businesses|organi[sz]ations|companies)|revolutioni[sz](?:e|ing)|disrupt(?:ive|ing) (?:the|solutions?|innovation|technolog\w+)|thought leaders?(?:hip)?)\b/i,
    title: "Stock phrases that say nothing specific",
    impact: "A visitor decides in seconds whether you solve their problem. These words could sit on any company’s page, so they answer nothing.",
    fix: "Replace each phrase with what you do, for whom, and what changes for them.",
    example: "Before: “Innovative end-to-end solutions.”  After: “We design, print and post your statements, so your team doesn’t have to.”",
    authorities: ["plain"], effort: "A few hours",
  },
];

/** Split a block into sentences without breaking on "e.g." or "No. 1". */
export function sentences(text: string): string[] {
  return text
    .replace(/\b(e\.g|i\.e|etc|mr|mrs|ms|dr|no|st|vs|inc|ltd|co)\.\s/gi, (m) => m.replace(". ", ".\u0001"))
    .split(/(?<=[.!?。！？])\s+(?=\S)/)
    .map((s) => s.replace(/\u0001/g, " ").trim())
    .filter(Boolean);
}

const QUOTE_BLOCK = /^[“"«„'‘].{15,}[”"»“'’]?(?:\s*[-–—].*)?$/;

export const COPY_RULES = RULES.map((r) => ({ ...r, pattern: wholeWords(r.pattern), unless: r.unless && wholeWords(r.unless) }));

export function runCopyRules(blocks: TextBlock[], opts: { material: Material; language: string; sector: Sector }): { findings: RawFinding[]; ran: CopyRule[] } {
  const rules = COPY_RULES.filter(
    (r) => (r.lang ?? "en") === opts.language && (!r.on || r.on.includes(opts.material)) && (!r.sector || r.sector.includes(opts.sector)),
  );
  const hits = new Map<string, { quote: string; where: string }[]>();
  const seen = new Set<string>();

  for (const b of blocks) {
    if (b.quoted || (opts.material === "website" && QUOTE_BLOCK.test(b.text))) continue;
    for (const s of sentences(b.text)) {
      if (s.length > 1500) continue;
      for (const r of rules) {
        const m = s.match(r.pattern);
        if (!m || r.unless?.test(s)) continue;
        const key = `${r.id}|${s.toLowerCase()}`; // menus and footers repeat on every page
        if (seen.has(key)) continue;
        seen.add(key);
        const at = Math.max(0, (m.index ?? 0) - 90);
        const quote = s.length <= 220 ? s : (at ? "…" : "") + clip(s.slice(at), 220);
        hits.set(r.id, [...(hits.get(r.id) ?? []), { quote, where: b.where }]);
      }
    }
  }

  const findings: RawFinding[] = [];
  for (const r of rules) {
    const ev = hits.get(r.id);
    if (!ev) continue;
    // One stock phrase is normal writing. A pattern of them is a problem.
    if (r.id === "clarity-jargon" && ev.length < (opts.material === "website" ? 3 : 2)) continue;
    findings.push({
      ruleId: r.id, dimension: r.dimension, severity: r.severity, confidence: r.confidence, title: r.title, impact: r.impact,
      evidence: ev.slice(0, 5), occurrences: ev.length, fix: r.fix, example: r.example, authorities: r.authorities ?? [], effort: r.effort ?? "A few hours",
    });
  }
  return { findings, ran: rules };
}
