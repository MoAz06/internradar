import type { RoleKind } from "./types.ts";

/** Pay a company states, matched to the roles it is stated for. Only figures from the company's own
 * pages (the `pay` lines in the country files say where). A role with no entry here shows no pay.
 *
 * `label` is for the role page, `short` for the list.
 * `month` is the lowest stated figure as euros a month, for sorting only. It is left out when the
 * page doesn't name the period. Other currencies are converted at fixed rates (see `rates`). */
export type Pay = { label: string; short: string; month?: number; salary?: Salary };

/** The stated figure in the company's own currency and period; aboutMonth works out the monthly amount from it.
 * Only set when the page names the period. `max: "open"` is for "at least". */
export type Salary = { currency: keyof typeof rates; unit: "HOUR" | "WEEK" | "MONTH" | "YEAR"; min: number; max?: number | "open" };
type Rule = { kind?: RoleKind; title?: RegExp; pay: Pay };

/** Fixed rates for sorting only. The figure people see stays in the company's own currency. */
export const rates = { EUR: 1, GBP: 1.17, CHF: 1.06, PLN: 0.235 };
const yearly = (n: number, cur: keyof typeof rates = "EUR") => Math.round((n / 12) * rates[cur]);
const monthly = (n: number, cur: keyof typeof rates = "EUR") => Math.round(n * rates[cur]);

/** The sorting value and the structured figure from one stated amount, a week, month or year. */
function paid(unit: "WEEK" | "MONTH" | "YEAR", currency: keyof typeof rates, min: number, max?: number | "open"): Pick<Pay, "month" | "salary"> {
  const month = unit === "YEAR" ? yearly(min, currency) : unit === "WEEK" ? monthly((min * 52) / 12, currency) : monthly(min, currency);
  return { month, salary: { currency, unit, min, ...(max === undefined ? {} : { max }) } };
}

const lloyds: Rule[] = [{ kind: "Graduate", pay: { label: "£48,500 (graduate schemes, period not stated)", short: "£48,500" } }];

export const payRules: Record<string, Rule[]> = {
  "da-vinci-trading": [{ kind: "Graduate", pay: { label: "€100,000 a year base salary, a €20,000 sign-on bonus and variable pay", short: "€100k/yr", ...paid("YEAR", "EUR", 100000) } }],
  asml: [{ kind: "Internship", pay: { label: "€600 a month for EU students on a bachelor's or master's (full time)", short: "€600/mo", ...paid("MONTH", "EUR", 600) } }],
  bol: [{ kind: "Internship", pay: { label: "€550 a month", short: "€550/mo", ...paid("MONTH", "EUR", 550) } }],
  philips: [{ pay: { label: "€500 to €700 a month gross (full time), depending on education level", short: "€500–700/mo", ...paid("MONTH", "EUR", 500, 700) } }],
  "google-amsterdam": [
    { title: /Student Researcher/, pay: { label: "€68,500 (Bachelor's), €71,000 (Master's), €86,500 (PhD); the posting doesn't say if this is a year", short: "€68,500+" } },
    { title: /Product Deployment/, pay: { label: "€49,200 (Bachelor's), €49,000 (Master's); the posting doesn't say if this is a year", short: "€49,000+" } },
  ],
  microsoft: [{ pay: { label: "€800 a month base pay", short: "€800/mo", ...paid("MONTH", "EUR", 800) } }],
  ing: [
    { kind: "Internship", pay: { label: "€700 a month", short: "€700/mo", ...paid("MONTH", "EUR", 700) } },
    { kind: "Thesis", pay: { label: "€700 a month", short: "€700/mo", ...paid("MONTH", "EUR", 700) } },
  ],
  "abn-amro": [{ kind: "Internship", pay: { label: "€750 a month for a 36-hour week", short: "€750/mo", ...paid("MONTH", "EUR", 750) } }],
  "esa-estec": [{ kind: "Graduate", pay: { label: "€2,976.90 a month net in the Netherlands (2026, first step of grade F1)", short: "€2,977/mo net", ...paid("MONTH", "EUR", 2976.9) } }],
  dnb: [{ kind: "Graduate", pay: { label: "€3,840 to €6,170 gross a month for 36 hours", short: "€3,840–6,170/mo", ...paid("MONTH", "EUR", 3840, 6170) } }],
  achmea: [
    { kind: "Internship", pay: { label: "€650 gross a month", short: "€650/mo", ...paid("MONTH", "EUR", 650) } },
    { kind: "Graduate", pay: { label: "€3,323 a month for a 34-hour week", short: "€3,323/mo", ...paid("MONTH", "EUR", 3323) } },
  ],
  "deloitte-amsterdam": [{ kind: "Thesis", pay: { label: "€1,000 a month", short: "€1,000/mo", ...paid("MONTH", "EUR", 1000) } }],
  "accenture-amsterdam": [{ title: /^(Afstudeerstage Data|Scriptiestage Cyber)/, pay: { label: "€500 a month for 40 hours, plus travel costs", short: "€500/mo", ...paid("MONTH", "EUR", 500) } }],
  "capgemini-utrecht": [
    { kind: "Graduate", pay: { label: "€3,730 a month to start, including a €750 mobility allowance and holiday pay", short: "€3,730/mo", ...paid("MONTH", "EUR", 3730) } },
    { pay: { label: "€500 gross a month", short: "€500/mo", ...paid("MONTH", "EUR", 500) } },
  ],
  vanderlande: [{ pay: { label: "€500 a month for bachelor's, €550 for master's students (40 hours), plus travel costs", short: "€500–550/mo", ...paid("MONTH", "EUR", 500, 550) } }],
  rabobank: [
    { title: /DevOps/, pay: { label: "€4,007.80 a month for a 40-hour week, plus a thirteenth month and 8% holiday allowance", short: "€4,008/mo", ...paid("MONTH", "EUR", 4007.8) } },
    { title: /Data & Analytics|IT & Engineering/, pay: { label: "€4,007.80 on the programme page (period not stated there)", short: "€4,008" } },
    { title: /Business & IT/, pay: { label: "€3,600 on the programme page (period not stated)", short: "€3,600" } },
  ],
  mendix: [{ pay: { label: "€52,100 to €78,200 a year, plus incentive pay", short: "€52–78k/yr", ...paid("YEAR", "EUR", 52100, 78200) } }],
  kpn: [
    { kind: "Graduate", pay: { label: "€3,900 a month gross for 40 hours, plus a 13th month and 8% holiday pay", short: "€3,900/mo", ...paid("MONTH", "EUR", 3900) } },
    { kind: "Internship", pay: { label: "€600 a month gross for a 40-hour week", short: "€600/mo", ...paid("MONTH", "EUR", 600) } },
  ],
  "tno-den-haag": [
    { kind: "Internship", pay: { label: "€615 a month (full time)", short: "€615/mo", ...paid("MONTH", "EUR", 615) } },
    { kind: "Thesis", pay: { label: "€615 a month (full time)", short: "€615/mo", ...paid("MONTH", "EUR", 615) } },
  ],
  "hudson-river-trading-london": [
    { kind: "Internship", pay: { label: "£4,350 a week base salary, plus a signing bonus, housing and meals", short: "£4,350/wk", ...paid("WEEK", "GBP", 4350) } },
  ],
  arm: [{ pay: { label: "£48,000 a year (Bachelor's) or £49,000 (Master's)", short: "£48–49k/yr", ...paid("YEAR", "GBP", 48000, 49000) } }],
  "microsoft-research-cambridge": [{ pay: { label: "£4,853 a month base pay", short: "£4,853/mo", ...paid("MONTH", "GBP", 4853) } }],
  "graphcore-bristol": [
    { kind: "Graduate", pay: { label: "£45,000 a year", short: "£45k/yr", ...paid("YEAR", "GBP", 45000) } },
    { kind: "Internship", pay: { label: "£2,500 a month", short: "£2,500/mo", ...paid("MONTH", "GBP", 2500) } },
  ],
  "graphcore-gdansk": [{ kind: "Internship", pay: { label: "Up to PLN 9,500 a month gross for full-time work, adjusted to the agreed hours", short: "≤ PLN 9,500/mo" } }],
  "lloyds-banking-group-leeds": [
    ...lloyds,
    { title: /Industrial Placement/, pay: { label: "£29,000 (period not stated)", short: "£29,000" } },
  ],
  "lloyds-banking-group-bristol": lloyds,
  "lloyds-banking-group-edinburgh": lloyds,
  "lloyds-banking-group-manchester": lloyds,
  "lloyds-banking-group-halifax": lloyds,
  "lloyds-banking-group-chester": lloyds,
  "bae-systems-frimley": [{ pay: { label: "£34,000 a year plus a £2,000 welcome bonus", short: "£34k/yr", ...paid("YEAR", "GBP", 34000) } }],
  bosch: [{ title: /Mandatory|Pflichtpraktikum/i, pay: { label: "€1,505 a month for mandatory internships (Bosch student page)", short: "€1,505/mo", ...paid("MONTH", "EUR", 1505) } }],
  "google-munich": [{ title: /Student Researcher/, pay: { label: "€68,500 a year (Bachelor's), €71,000 (Master's), €85,000 (PhD)", short: "€68.5k+/yr", ...paid("YEAR", "EUR", 68500, 85000) } }],
  "sap-germany": [{ title: /STAR/, pay: { label: "€2,150 a month in year 1 and €2,280 a month in year 2", short: "€2,150/mo", ...paid("MONTH", "EUR", 2150, 2280) } }],
  "cariad-ingolstadt": [{ pay: { label: "€13.90 an hour, 35 hours a week", short: "€13.90/hr", month: Math.round((13.9 * 35 * 52) / 12), salary: { currency: "EUR", unit: "HOUR", min: 13.9 } } }],
  "sbb-bern": [
    { title: /Hochschulpraktikum/, pay: { label: "CHF 2,800 a month during the Bachelor, CHF 3,800 after it and during the Master, CHF 4,800 after the Master (100%)", short: "CHF 2,800+/mo", ...paid("MONTH", "CHF", 2800, 4800) } },
    { title: /Career Starter/, pay: { label: "CHF 80,000 a year (100%)", short: "CHF 80k/yr", ...paid("YEAR", "CHF", 80000) } },
  ],
  sensirion: [{ kind: "Internship", pay: { label: "CHF 3,000 (Bachelor's student) or CHF 3,800 (Master's graduate); the page doesn't say per month", short: "CHF 3,000+" } }],
  "swiss-post-bern": [{ title: /Hochschulpraktikum/, pay: { label: "CHF 45,000 to 55,000 a year in the bachelor, CHF 50,000 to 65,000 in the master (gross, 13th month included)", short: "CHF 45k+/yr", ...paid("YEAR", "CHF", 45000, 65000) } }],
  "google-paris": [
    { title: /Student Researcher/, pay: { label: "€53,000 (Bachelor's), €54,000 (Master's), €66,000 (PhD); period not stated", short: "€53,000+" } },
    { title: /PhD Intern/, pay: { label: "€66,000; period not stated", short: "€66,000" } },
  ],
  "doctolib-paris": [{ title: /Software Engineering Intern/, pay: { label: "€1,500 a month gross", short: "€1,500/mo", ...paid("MONTH", "EUR", 1500) } }],
  "alan-paris": [{ title: /Summer Intern/, pay: { label: "€2,800 a month gross", short: "€2,800/mo", ...paid("MONTH", "EUR", 2800) } }],
  "cloudflare-lisbon": [{ pay: { label: "€2,450 a month (Portugal based hires)", short: "€2,450/mo", ...paid("MONTH", "EUR", 2450) } }],
  "intel-gdansk": [{ pay: { label: "At least PLN 68,880 a year", short: "PLN 68.9k+/yr", ...paid("YEAR", "PLN", 68880, "open") } }],
  "google-warsaw": [
    { title: /Software Engineering PhD/, pay: { label: "PLN 210,000; period not stated", short: "PLN 210,000" } },
    { title: /Data Science PhD/, pay: { label: "PLN 192,000 a year", short: "PLN 192k/yr", ...paid("YEAR", "PLN", 192000) } },
  ],
  "citi-warsaw": [{ pay: { label: "PLN 57,672 to 88,200; period not stated", short: "PLN 57,672+" } }],
  "revolut-krakow": [
    { kind: "Graduate", pay: { label: "PLN 18,400 a month base, gross", short: "PLN 18,400/mo", ...paid("MONTH", "PLN", 18400) } },
    { kind: "Internship", pay: { label: "PLN 9,500 a month base, gross", short: "PLN 9,500/mo", ...paid("MONTH", "PLN", 9500) } },
  ],
  "dynatrace-linz": [{ pay: { label: "€2,139 a month gross for HTL students, €2,632 for university and FH students", short: "€2,139+/mo", ...paid("MONTH", "EUR", 2139, 2632) } }],
  "infineon-villach": [{ title: /Ferial/, pay: { label: "€2,579.44 a month gross (bachelor) or €3,009.82 (master), full time", short: "€2,579+/mo", ...paid("MONTH", "EUR", 2579.44, 3009.82) } }],
  "nxp-hamburg": [{ title: /Working Student|Werkstudent/i, pay: { label: "€19.40 an hour, up to 18 hours a week; in Hamburg €20.00 from the 7th month", short: "€19.40/hr", month: Math.round((19.4 * 18 * 52) / 12), salary: { currency: "EUR", unit: "HOUR", min: 19.4 } } }],
  "ericsson-milan": [{ kind: "Internship", title: /Engineer|Solution/i, pay: { label: "€1,000 a month plus meal vouchers of €9", short: "€1,000/mo", ...paid("MONTH", "EUR", 1000) } }],
  "thales-madrid": [{ title: /IS-IT/, pay: { label: "€1,150 a month gross, one year full time", short: "€1,150/mo", ...paid("MONTH", "EUR", 1150) } }],
  "leonardo-uk": [{ kind: "Graduate", pay: { label: "£34,000 a year, plus a £1,000 welcome bonus and a £1,000 exit bonus", short: "£34k/yr", ...paid("YEAR", "GBP", 34000) } }, { title: /^Industrial Placement (Antenna|Microwave) Engineer$/, pay: { label: "£26,228 a year", short: "£26.2k/yr", ...paid("YEAR", "GBP", 26228) } }],
  "intel-munich": [
    { title: /Physical Design/, pay: { label: "At least €28,920 a year (master's or PhD)", short: "€28.9k+/yr", ...paid("YEAR", "EUR", 28920, "open") } },
    { kind: "Internship", pay: { label: "At least €11,870 a year", short: "€11.9k+/yr", ...paid("YEAR", "EUR", 11870, "open") } },
  ],
  "intel-leixlip": [{ pay: { label: "At least €35,100 a year", short: "€35.1k+/yr", ...paid("YEAR", "EUR", 35100, "open") } }],
  "bending-spoons-milan": [{ kind: "Graduate", pay: { label: "Typical offers €66,065 to €107,837 a year outside London", short: "€66–108k/yr", ...paid("YEAR", "EUR", 66065, 107837) } }],
  "amazon-italy": [{ kind: "Internship", pay: { label: "€1,800 a month", short: "€1,800/mo", ...paid("MONTH", "EUR", 1800) } }],
  "doctolib-milan": [{ title: /AI Engineer Intern/, pay: { label: "€1,000 a month gross", short: "€1,000/mo", ...paid("MONTH", "EUR", 1000) } }],
  "stripe-dublin": [
    { kind: "Internship", pay: { label: "€52,800 a year", short: "€52,800/yr", ...paid("YEAR", "EUR", 52800) } },
    { kind: "Graduate", pay: { label: "€64,000 to €96,000 a year", short: "€64–96k/yr", ...paid("YEAR", "EUR", 64000, 96000) } },
  ],
  "stripe-london": [
    { kind: "Internship", pay: { label: "£49,200 a year", short: "£49,200/yr", ...paid("YEAR", "GBP", 49200) } },
    { kind: "Graduate", pay: { label: "£60,000 to £90,000 a year", short: "£60–90k/yr", ...paid("YEAR", "GBP", 60000, 90000) } },
  ],
  "stripe-barcelona": [{ kind: "Graduate", pay: { label: "€46,200 to €69,400 a year", short: "€46–69k/yr", ...paid("YEAR", "EUR", 46200, 69400) } }],
  "adobe-basel": [{ kind: "Internship", pay: { label: "CHF 96,000 a year", short: "CHF 96k/yr", ...paid("YEAR", "CHF", 96000) } }],
  "adobe-london": [{ kind: "Internship", pay: { label: "£75,000 a year", short: "£75,000/yr", ...paid("YEAR", "GBP", 75000) } }],
  "hpe-italy": [{ kind: "Internship", pay: { label: "€800 a month", short: "€800/mo", ...paid("MONTH", "EUR", 800) } }],
  "marvell-pavia": [{ kind: "Internship", pay: { label: "€21,250 to €28,750 a year base pay", short: "€21–29k/yr", ...paid("YEAR", "EUR", 21250, 28750) } }],
  "affirm-london": [{ kind: "Graduate", pay: { label: "£80,000 to £118,000 a year base pay", short: "£80–118k/yr", ...paid("YEAR", "GBP", 80000, 118000) } }],
  "pinterest-dublin": [
    { title: /Software Engineering/, pay: { label: "€3,500 to €3,700 a month", short: "€3,500–3,700/mo", ...paid("MONTH", "EUR", 3500, 3700) } },
    { title: /Machine Learning/, pay: { label: "€5,000 to €6,250 (the posting doesn't say if this is a month)", short: "€5,000–6,250" } },
  ],
  "pigment-paris": [{ kind: "Internship", pay: { label: "€2,000 a month", short: "€2,000/mo", ...paid("MONTH", "EUR", 2000) } }],
  "sierra-london": [{ kind: "Graduate", pay: { label: "£120,000 to £140,000 a year plus equity", short: "£120–140k/yr", ...paid("YEAR", "GBP", 120000, 140000) } }],
  "talos-london": [{ title: /Quantitative Analyst/, pay: { label: "£24 an hour", short: "£24/hr" } }],
  "sentry-vienna": [
    { kind: "Internship", pay: { label: "€2,800 to €3,285 a month", short: "€2,800–3,285/mo", ...paid("MONTH", "EUR", 2800, 3285) } },
    { kind: "Graduate", pay: { label: "€75,000 to €80,000 a year plus equity", short: "€75–80k/yr", ...paid("YEAR", "EUR", 75000, 80000) } },
  ],
  "cern-geneva": [
    { title: /Summer Student/, pay: { label: "CHF 94 a day, tax free", short: "CHF 94/day" } },
    { title: /Short Term Internship/, pay: { label: "CHF 1,593 a month", short: "CHF 1,593/mo", ...paid("MONTH", "CHF", 1593) } },
  ],
  "pa-consulting-uk": [
    { title: /Summer Internship/, pay: { label: "£27,000 (the posting doesn't say if this is a year)", short: "£27,000" } },
    { title: /Digital & Data/, pay: { label: "£36,500 a year", short: "£36,500/yr", ...paid("YEAR", "GBP", 36500) } },
    { title: /Electronic Engineer/, pay: { label: "£31,000 a year plus a £3,500 transport allowance", short: "£31,000/yr", ...paid("YEAR", "GBP", 31000) } },
  ],
  "airbus-spain": [{ title: /Xplorer/, pay: { label: "€450 a month gross for 25 hours a week (Xplorer programme)", short: "€450/mo", ...paid("MONTH", "EUR", 450) } }],
  "thales-uk": [{ kind: "Graduate", pay: { label: "£34,000 a year", short: "£34,000/yr", ...paid("YEAR", "GBP", 34000) } }],
  "visa-warsaw": [
    { kind: "Internship", pay: { label: "PLN 120,000 a year", short: "PLN 120k/yr", ...paid("YEAR", "PLN", 120000) } },
    { kind: "Graduate", pay: { label: "PLN 148,675 a year", short: "PLN 148.7k/yr", ...paid("YEAR", "PLN", 148675) } },
  ],
  "fever-madrid": [{ kind: "Graduate", pay: { label: "Up to €24,000 gross a year for a full-time schedule, as an Excellence Scholarship", short: "≤ €24k/yr" } }],
  "shift-technology-paris": [{ kind: "Internship", pay: { label: "€2,000 a month gross", short: "€2,000/mo", ...paid("MONTH", "EUR", 2000) } }],
  "musixmatch-bologna": [{ kind: "Internship", pay: { label: "€800 a month", short: "€800/mo", ...paid("MONTH", "EUR", 800) } }],
  "prima-london": [
    { title: /^Math, Physics/, pay: { label: "£80,000 to £160,000 a year (the posting says salaries start from £80k)", short: "£80–160k/yr", ...paid("YEAR", "GBP", 80000, 160000) } },
    { title: /^Junior Software Engineer/, pay: { label: "£36,000 to £70,000 a year", short: "£36–70k/yr", ...paid("YEAR", "GBP", 36000, 70000) } },
  ],
  "prima-madrid": [{ kind: "Graduate", pay: { label: "€50,000 to €100,000 a year (the posting says salaries start from €50k)", short: "€50–100k/yr", ...paid("YEAR", "EUR", 50000, 100000) } }],
  "prima-milan": [{ kind: "Graduate", pay: { label: "€60,000 a year for graduates, up to €85,000 with 2 to 3 years of experience", short: "€60–85k/yr", ...paid("YEAR", "EUR", 60000, 85000) } }],
  "exact-delft": [{ kind: "Internship", pay: { label: "€500 internship allowance (period not stated)", short: "€500" } }],
  "stmicroelectronics-graz": [{ kind: "Internship", pay: { label: "€2,781.95 a month gross (full time)", short: "€2,782/mo", ...paid("MONTH", "EUR", 2781.95) } }],
  "hudson-river-trading-dublin": [{ kind: "Graduate", pay: { label: "$100,000 to $150,000 a year base (or local equivalent), plus bonuses", short: "$100–150k/yr" } }],
  "nvidia-germany": [{ kind: "Internship", title: /^Software Engineering Intern - 2027$/, pay: { label: "€52,800 to €91,520 a year (expected annual rate, pro-rated for the internship)", short: "€52.8–91.5k/yr", ...paid("YEAR", "EUR", 52800, 91520) } }],
  "hp-barcelona": [{ kind: "Graduate", title: /^Graduate (Software Robotics|Electrical) Engineer$/, pay: { label: "€33,550 to €38,600 a year base, plus an annual cash bonus", short: "€33.6–38.6k/yr", ...paid("YEAR", "EUR", 33550, 38600) } }],
  "roche-sant-cugat": [{ kind: "Internship", pay: { label: "€30,000 expected salary, according to the posting", short: "€30,000" } }],
  "qualcomm-barcelona": [{ kind: "Internship", pay: { label: "€40,116 to €50,400 a year gross, two additional months of pay included", short: "€40.1–50.4k/yr", ...paid("YEAR", "EUR", 40116, 50400) } }],
  "marvell-madrid": [{ kind: "Internship", pay: { label: "€11 to €16 an hour base pay", short: "€11–16/hr" } }],
};

const symbol: Record<keyof typeof rates, string> = { EUR: "€", GBP: "£", CHF: "CHF ", PLN: "PLN " };
const toMonth = (n: number, unit: "WEEK" | "YEAR") => Math.round((unit === "WEEK" ? (n * 52) / 12 : n / 12) / 10) * 10;

/** A yearly or weekly figure as about a month, in the company's own currency: "≈ £18,850". Undefined for
 * a figure that is already monthly, an hourly rate (the hours vary) or a page that names no period.
 * `full` gives a range in whole numbers ("≈ €4,340–6,520"), `short` in thousands for the narrow pay
 * column ("≈ €4.3–6.5k"), `from` only the lowest figure ("≈ €4,340+"). */
export function aboutMonth(s: Salary | undefined, style: "full" | "short" | "from" = "full"): string | undefined {
  if (!s || (s.unit !== "YEAR" && s.unit !== "WEEK")) return undefined;
  const unit = s.unit;
  const n = (v: number) => toMonth(v, unit).toLocaleString("en-GB");
  const k = (v: number) => String(Math.round(toMonth(v, unit) / 100) / 10);
  const at = `≈ ${symbol[s.currency]}`;
  if (typeof s.max === "number" && style === "full") return `${at}${n(s.min)}–${n(s.max)}`;
  if (typeof s.max === "number" && style === "short") return `${at}${k(s.min)}–${k(s.max)}k`;
  return `${at}${n(s.min)}${s.max !== undefined ? "+" : ""}`;
}

// The list shows every yearly or weekly figure as about a month, so pay compares at a glance. The label
// keeps the figure as the company states it, for the role page and the details.
for (const rules of Object.values(payRules))
  for (const { pay } of rules) {
    const month = aboutMonth(pay.salary, pay.short.includes("–") ? "short" : "from");
    if (month) pay.short = `${month}/mo`;
  }

/** The stated pay for one role, if its company states one that covers it. */
export function payFor(slug: string, title: string, kind: RoleKind): Pay | undefined {
  return payRules[slug]?.find((r) => (!r.kind || r.kind === kind) && (!r.title || r.title.test(title)))?.pay;
}
