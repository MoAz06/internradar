// The job boards the companies on the list use, and what counts as an early-career role on them.
// Used by the nightly discover run and by the script that turns what it finds into drafts.

import { companies, countries } from "../data/companies.ts";

export type Board =
  | { ats: "greenhouse"; board: string }
  | { ats: "lever"; board: string; eu: boolean }
  | { ats: "ashby"; board: string }
  | { ats: "smartrecruiters"; board: string }
  | { ats: "workday"; origin: string; tenant: string; site: string }
  | { ats: "amazon" }
  | { ats: "oracle"; origin: string; site: string }
  | { ats: "eightfold"; origin: string; domain: string };

/** Eightfold career sites and the domain their search API wants. Only sites whose public search answers us
 * (Microsoft's answers 429 to every request, so it isn't here). */
const eightfold: Record<string, string> = {
  "careers.qualcomm.com": "qualcomm.com",
  "jobs.infineon.com": "infineon.com",
  "jobs.ericsson.com": "ericsson.com",
  // the search wants the company's long domain: with st.com it answers 404
  "stmicroelectronics.eightfold.ai": "stmicroelectronics.com",
};

export function boardKey(b: Board): string {
  if (b.ats === "workday") return `workday:${b.tenant}/${b.site}`;
  if (b.ats === "amazon") return "amazon";
  if (b.ats === "oracle") return `oracle:${new URL(b.origin).hostname}/${b.site}`;
  if (b.ats === "eightfold") return `eightfold:${b.domain}`;
  return `${b.ats}:${b.board.toLowerCase()}`;
}

export function boardOf(url: string): Board | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  const h = u.hostname;
  const parts = u.pathname.split("/").filter(Boolean);
  if (h.endsWith("greenhouse.io")) {
    if (u.searchParams.get("for")) return { ats: "greenhouse", board: u.searchParams.get("for")! };
    if (h.startsWith("boards-api") && parts[1] === "boards" && parts[2]) return { ats: "greenhouse", board: parts[2] };
    if (parts[0] && parts[0] !== "embed") return { ats: "greenhouse", board: parts[0] };
    return null;
  }
  if (h === "jobs.lever.co" || h === "jobs.eu.lever.co") return parts[0] ? { ats: "lever", board: parts[0], eu: h.includes(".eu.") } : null;
  if (h === "api.lever.co" || h === "api.eu.lever.co") return parts[2] ? { ats: "lever", board: parts[2], eu: h.includes(".eu.") } : null;
  if (h === "jobs.ashbyhq.com") return parts[0] ? { ats: "ashby", board: parts[0] } : null;
  if (h === "jobs.smartrecruiters.com" || h === "careers.smartrecruiters.com") return parts[0] ? { ats: "smartrecruiters", board: parts[0] } : null;
  if (h === "api.smartrecruiters.com" && parts[2]) return { ats: "smartrecruiters", board: parts[2] };
  if (h === "amazon.jobs" || h === "www.amazon.jobs") return { ats: "amazon" };
  // Danske Bank's board is on Oracle's EU cloud, .oraclecloud.eu
  if (h.endsWith(".oraclecloud.com") || h.endsWith(".oraclecloud.eu")) {
    const site = u.pathname.match(/\/sites\/([^/]+)/)?.[1];
    return site ? { ats: "oracle", origin: u.origin, site } : null;
  }
  if (eightfold[h]) return { ats: "eightfold", origin: u.origin, domain: eightfold[h] };
  const wd = h.match(/^([^.]+)\.(?:wd\d+\.)?myworkdayjobs\.com$/);
  if (wd) {
    const p = parts.filter((x) => !/^[a-z]{2}-[A-Z]{2}$/.test(x));
    if (p[0] === "wday" && p[1] === "cxs" && p[3]) return { ats: "workday", origin: u.origin, tenant: p[2], site: p[3] };
    if (p[0]) return { ats: "workday", origin: u.origin, tenant: wd[1], site: p[0] };
  }
  return null;
}

/** The posting's own id, so a role on the list matches the same job on the board. */
export function jobId(url: string): string | null {
  const m =
    url.match(/[?&]token=(\d+)/) ??
    url.match(/[?&]gh_jid=(\d+)/) ??
    url.match(/\/jobs\/(\d{5,})/) ??
    // Goldman Sachs: higher.gs.com/roles/175426 is job 175426 on its Oracle board
    url.match(/higher\.gs\.com\/roles\/(\d{5,})/) ??
    // Oracle: /sites/CX_1001/job/210806793, before the rule below picks the site number
    url.match(/\/job\/(\d{5,})(?:[/?#]|$)/) ??
    url.match(/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i) ??
    url.match(/_([A-Z]{0,4}[-_]?\d{4,}(?:-\d+)?)(?:[/?#]|$)/) ??
    url.match(/\/(\d{9,})(?:[-/?#]|$)/);
  return m ? m[1].toLowerCase() : null;
}

/** Dutch and German compounds have no \b before "stage" or "praktikum", so they're named here: "Afstudeerstage",
 * "Meewerkstage", "Pflichtpraktikum", "Bachelorarbeit". Not a loose \w*stage, which would take "Backstage" and
 * "Multistage Amplifier" too. "Graduation" is the English for "afstuderen": Vanderlande's "Graduation: ..." and
 * "Graduation Assignment" elsewhere. */
export const early =
  /\b(intern|interns|internship|internships|graduate|graduates|grad|grads|new grad|student|students|trainee|traineeship|placement|thesis|praktik\w*|praktikum|\w+praktik\w*|praxissemester|werkstudent\w*|werkstudier\w*|working student|stagiair\w*|stage|stagiaire|afstudeer\w*|(meewerk|onderzoeks|snuffel|eind|bachelor|master|minor)stages?|stage(opdracht|plek|plaats)\w*|scriptie\w*|(bachelor|master)proef\w*|graduation|alternance|alternant|tirocinio|tirocinante|pr[aá]cticas|becari[oa]|summer analyst|summer associate|early careers?|apprentice\w*|ausbildung|duales studium|(bachelor|master)arbeit\w*|abschlussarbeit\w*|exjobb|harjoittelija|trainee\w*)\b/i;
/** A tech word in the title. "e?lectroni" finds "électronique" too: \b doesn't take the é for a letter, so the word is
 * found from its l. */
export const tech =
  /\b(software|softwareentwickl\w*|developer|d[ée]veloppeu\w*|d[ée]veloppement (applicati\w*|d['’]applications?)|logiciel\w*|data|ai|intelligence artificielle|machine learning|ml|deep learning|quant\w*|hardware|embedded|embarqu\w*|firmware|fpga|asic|chip|silicon|semiconductor|cloud|kubernetes|security|cyber\w*|devops|sysops|platform engineer\w*|backend|back[- ]end|front[- ]?end|full[- ]?stack|react|compilers?|gpu|computer\w*|sw|informati\w*|it|algorithm\w*|robotic\w*|robotik|infrastructure|sre|site reliability|linux|kernel|analytics|mlops|llm|computer vision|simulation|\w*e?lectroni(?!cien)\w*|\w*elektronik(?!er)\w*|programm\w*|python|java|javascript|typescript|rust|tech|research engineer|research scientist|digital design|analog design|mixed[- ]signal|ic design|circuit design|soc|pmic|tape[- ]?out|circuits? int[ée]gr[ée]s|conception (num[ée]rique|de circuits|circuits?)|v[ée]rification|databases?|cryptograph\w*|hw|hil|artificial intelligence|gen[- ]?ai|k[üu]nstliche intelligenz|low[- ]code|analog(ue)? (ic )?designers?|layout designers?|circuits design|(field|product|power) applications|product validation|microcontrollers?|microwave engineers?|antenna engineers?|solutions? architects?|smart analog(ue)?|development[- ](security[- ])?operations|retrieval[- ]augmented|applied scientist|mems|gan|windows engineer|query engines?|photoni\w*|test automation|dev engineer\w*|sde|datenanaly\w*|bildverarbeitung|image processing|webanwendung\w*|webentwicklung|web development|web applications?|signalverarbeitung|signal processing|dsp|high performance comput\w*|hpc|bgp|radar|formal methods|stm32|switched.capacitor|model.based systems engineering|analog layout|ic layout|signal integrity|electro-?optic\w*|mulesoft|uwb|5g|6g|modem\w*|radio interface|wireless|network engineer\w*|core network|ipv6|ip v6|ing[ée]nieur\S*\s+syst[èe]me\w*|urbanisation si|automated driving|autonomous driving|fahrerassistenz\w*|adas|donn[ée]es|d[ée]veloppement|automati[sz]\w*|automation|d[ée]ploiement|g[ée]ospatia\w*|t[ée]l[ée]com\w*|t[ée]l[ée]phonie|network\w*|r[ée]seaux?)\b/i;
/** Goldman Sachs puts the division in the title: "| Engineering |" is tech, and "Quantitative Strats" is quant
 * even next to "Sales and Trading" or "Asset and Wealth Management". */
export const division = /\bquantitative strats\b|\|\s*engineering\s*\|/i;
/** Jobs that are not a tech study's, even when "engineer" or "data" is in the title. */
export const notTech =
  /\b(physical\)? security|security (officer|guard|specialist)|marketing|seo|sales|affaires|business develop\w*|business analy\w*|conseil|data protection|protection des donn[ée]es|datenschutz|internal controls?|commercial\w*|technician|techniker|\w*management\w*|\w*logisti\w*|kundenauftrag\w*|einkauf|vertrieb|account (manager|executive)|finance|financial|accounting|audit\w*|tax|controlling|hr|human resources|people|talent|recruit\w*|recrutement|legal|law|compliance|conformit\w*|grc|governance|gouvernance|r[ée]glementaire|regulatory|procurement|purchasing|supply chain|logistics|warehouse|communications?|pr|public relations|journalis\w*|content|social media|designer|(graphic|product|ux|ui|visual|interior|fashion|service) design\w*|ux|graphic|operations|office|admin\w*|assistant|executive assistant|customer|support|service desk|helpdesk|quality|mechanical|civil|chemical|chemistry|biolog\w*|clinical|medical|nurse|pharma\w*|manufacturing|production|facilit\w*|construction|real estate|strategy|strat[ée]gie|consult\w*|beratung|product manager|project manager|program manager|investment|banking|analyst relations|policy|translator|teacher|tutor)\b/i;
/** A title that is plainly a tech role. "IT" only in capitals, so "it" in a sentence doesn't count. */
export const strongTech =
  /\b(software|softwareentwickl\w*|developer|entwickler\w*|d[ée]veloppeu\w*|d[ée]veloppement (applicati\w*|d['’]applications?)|logiciel\w*|programmier\w*|programming|data|machine learning|ml|ai|intelligence artificielle|deep learning|computer vision|llm|nlp|quant|quants|quantitative|algorithm\w*|hardware|embedded|embarqu\w*|firmware|fpga|asic|silicon|semiconductor|chip design|digital design|analog design|mixed[- ]signal|ic design|circuit design|soc|pmic|tape[- ]?out|circuits? int[ée]gr[ée]s|conception (num[ée]rique|de circuits|circuits?)|v[ée]rification|backend|back[- ]end|front[- ]?end|full[- ]?stack|react|kubernetes|devops|sysops|mlops|sre|site reliability|linux|kernel|javascript|typescript|cloud|cyber\w*|security engineer\w*|information security|compilers?|gpu|sw|computer science|informatik\w*|informatics|informatica|informatique|information technology|information systems|robotic\w*|robotik|research engineer|research scientist|test automation|computer architecture|cryptograph\w*|hw|hil|artificial intelligence|gen[- ]?ai|k[üu]nstliche intelligenz|low[- ]code|analog(ue)? (ic )?designers?|layout designers?|circuits design|(field|product|power) applications|product validation|microcontrollers?|microwave engineers?|antenna engineers?|solutions? architects?|smart analog(ue)?|development[- ](security[- ])?operations|retrieval[- ]augmented|applied scientist|query engines?|photoni\w*|automotive security|platform engineer\w*|infrastructure engineer\w*|\w*e?lectroni(?!cien)\w*|\w*elektronik(?!er)\w*|dev engineer\w*|sde|datenanaly\w*|bildverarbeitung|image processing|webanwendung\w*|webentwicklung|web development|web applications?|signalverarbeitung|signal processing|dsp|high performance comput\w*|hpc|bgp|radar|formal methods|stm32|switched.capacitor|model.based systems engineering|analog layout|ic layout|signal integrity|electro-?optic\w*|mulesoft|uwb|5g|6g|modem\w*|radio interface|wireless|network engineer\w*|core network|ipv6|ip v6|ing[ée]nieur\S*\s+syst[èe]me\w*|urbanisation si|automated driving|autonomous driving|fahrerassistenz\w*|adas)\b/i;
export const strongIT = /\bIT\b|\bRF\b/;
/** C++ and C# on their own: a \b after "+" or "#" never matches, so they can't sit in the lists above. */
const cLangs = /\bc\+\+|\bc#/i;
/** "IA" is AI in French, Italian and Spanish titles. Only in capitals, like "IT", and loose: "IA / Contract Management"
 * is not a tech job. */
const ia = /\bIA\b|\bKI\b/;
/** Work for mechanical, process, lab or business students that a loose word ("simulation", "analytics", "tech")
 * pulls in: heat pumps, hydraulics, maintenance, training. */
const otherField =
  /\b(privacy|training|adoption|maintenance|reliability|heat pumps?|w[äa]rmepump\w*|axialkolben\w*|druckpulsation\w*|hydraul\w*|thermodynami\w*|lab assistant|qual|mechatroni\w*|d[ée]veloppement durable|sustainab\w*|nachhaltig\w*)\b/i;
/** Loose tech words that keep a title with a word like "medical" in it: "Physics Simulation for Medical ...". */
const looseKeep = /\b(simulation|python|software|research)\b/i;

/**
 * Whether a job title is a tech role, worth a draft. A title with a plain tech word always is. A title with only
 * a loose one ("Simulation von Druckpulsationen", "Customer Supply Chain & Analytics") is not when it also names
 * another field. Checked on 321 earlier drafts: it leaves out 16 that were closed and none that went on the list.
 * C++, C#, Linux, site reliability and the French words ("développeur", "logiciel", "électronique", "IA") came in on
 * 8 December 2026: without them that night's reading left out 45 tech stages, 43 of them in France. Chip design
 * (analog and mixed-signal design, IC design, SoC, tape-out, "conception numérique") came in on 9 December: 17 more.
 * Radio and radar (RF, 5G/6G, modem, UWB), networks, signal and image processing, "Datenanalyse", "KI", "Webanwendung",
 * "données", "développement", "ingénieur système" and "System Dev Engineer" came in on 10 December: 35 more over three
 * nights, while an "Elektroniker" training, business analysts and "conseil" stay out. Databases, cryptography,
 * photonics, "HW", "HIL", "Applied Scientist", automation and retrieval-augmented generation came in on 26 December.
 * "Artificial Intelligence" and "GenAI" written out, analog and layout designers, field, product and power applications,
 * product validation, MEMS and GaN came in on 28 December, with microwave and antenna engineers,
 * and solutions architects and "Robotik" on 29 December.
 */
export function techTitle(title: string): boolean {
  if (division.test(title) || cLangs.test(title)) return true;
  if (!tech.test(title) && !ia.test(title) && !strongIT.test(title)) return false;
  if (strongTech.test(title) || strongIT.test(title)) return true;
  if (otherField.test(title)) return false;
  return !(notTech.test(title) && !looseKeep.test(title));
}

/** Only the 16 countries the list covers, by name, local name or a city on it. */
const europe = new RegExp(
  [
    ...countries.map((k) => k.name),
    "UK", "England", "Scotland", "Wales", "Deutschland", "Nederland", "Schweiz", "Suisse", "Svizzera", "España", "Italia", "Sverige",
    "Danmark", "Suomi", "Norge", "Polska", "Österreich", "Belgique", "België",
    ...new Set(companies.map((c) => c.city)),
    "London", "Dublin", "Paris", "Berlin", "Munich", "München", "Zurich", "Zürich", "Geneva", "Lausanne", "Basel", "Amsterdam",
    "Rotterdam", "Utrecht", "Eindhoven", "Delft", "The Hague", "Den Haag", "Leiden", "Stockholm", "Gothenburg", "Copenhagen",
    "Helsinki", "Espoo", "Oslo", "Madrid", "Barcelona", "Lisbon", "Porto", "Warsaw", "Krakow", "Kraków", "Wroclaw", "Vienna", "Wien",
    "Brussels", "Antwerp", "Milan", "Milano", "Rome", "Turin", "Cambridge", "Oxford", "Edinburgh", "Manchester", "Bristol",
    "Hamburg", "Frankfurt", "Stuttgart", "Cologne", "Köln", "Dresden", "Aachen", "Karlsruhe", "Lyon", "Toulouse", "Grenoble", "Sophia",
  ]
    .map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|"),
  "i",
);
/** Workday often starts with a country code: "GB - Bristol", "DEU - Munich". Upper case only, as a whole word. */
const codes = /\b(GB|GBR|DE|DEU|NL|NLD|CH|CHE|IE|IRL|FR|FRA|SE|SWE|DK|DNK|FI|FIN|NO|NOR|ES|ESP|PT|PRT|PL|POL|AT|AUT|BE|BEL|IT|ITA)\b/;
export const inEurope = (loc: string) => europe.test(loc) || codes.test(loc);

/** A title as it is compared: lower case, single spaces. */
export const normTitle = (t: string) => t.toLowerCase().replace(/\s+/g, " ").trim();

/** One company entry a board belongs to. */
export type BoardCompany = { slug: string; name: string; city: string };

/** What discover found: a role on a board that is not on the list yet. */
export type Found = {
  board: string;
  /** The board itself, so the drafts script can read the posting. */
  spec: Board;
  /** Every company entry that uses this board; the posting's city decides which one it is. */
  companies: BoardCompany[];
  company: string;
  title: string;
  url: string;
  location: string;
  /** The board's own id or path for the posting. */
  ref: string;
  /** When the board says it was first published, YYYY-MM-DD, or "" when the board doesn't say. */
  posted: string;
  tech: boolean;
};

/** Stable key for a posting: never proposed twice under the same key. */
export const postingKey = (f: Pick<Found, "board" | "url">) => `${f.board}#${jobId(f.url) ?? f.url}`;

/** The boards in the order they're read tonight: the ones the last night didn't read come first, in that night's
 * order, and the rest keep their own order behind them. A night that runs out of time then carries on where the last
 * one stopped, instead of leaving the same boards out night after night. */
export function lastNightFirst<T>(boards: [string, T][], notRead: string[]): [string, T][] {
  const at = new Map<string, number>();
  for (const [i, k] of notRead.entries()) if (!at.has(k)) at.set(k, i);
  const rank = (k: string) => at.get(k) ?? notRead.length;
  return [...boards].sort((a, b) => rank(a[0]) - rank(b[0]));
}
