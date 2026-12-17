// The titles and descriptions that search engines show, and the text of the share button. Two rules: they only name
// what is on the page, and no two pages have the same one.

import { companies, countries } from "../data/companies.ts";
import type { Company, RoleKind } from "../data/types.ts";
import { isOpen, list } from "./answers.ts";
import { companyCount, companyOf } from "./companyNames.ts";
import { kinds, type Item } from "./items.ts";
import { slugOf, titleName } from "./landing.ts";
import { reapplyOn } from "./reapply.ts";
import { summerYear } from "./seasons.ts";
import { testsOf } from "./tests.ts";

/** A step: a test, a call, an interview you're told something about, or how many rounds there are. The word
 * "interview" alone is too little: "interviews may be recorded" is not a step. */
const steps = [
  /\b(?:online|technical|coding|programming|psychometric|cognitive|selection) (?:assessment|test|challenge|exercise|game|quiz)|one or more tests|assessment cent|superday|tryout|take-home|business case|case (?:study|exercise|interview)/i,
  /\b(?:recruiter|phone|video|intro|first|screening|short|minute) (?:\w+ )?(?:call|chat|screen|screening|conversation)\b|\bcall with\b/i,
  /\b(?:first|second|final|initial|technical|coding|behaviou?ral|video|phone|telephone|panel|in-person)(?:-round)? interviews?\b|one or more interviews|\bfinal (?:stage|round)\b/i,
  /\binterview(?:s|\(s\))? (?:with|by|are held)\b|\binterview\(s\)|\binterviews?, (?:an )?assessments?\b|(?:schedule|have|after) an interview\b/i,
  /\binvit\w+ (?:you )?(?:to|for) (?:an? )?(?:job )?interviews?\b|\b(?:entretien|entrevista|colloquio)/i,
  /\b(?:\d|one|two|three|four|five|six|seven) (?:\w+ )?(?:steps|rounds|stages|interviews)\b/i,
];

/** A line that says something is missing, or what the form asks, is not a step. */
const noStep = /\bneither\b|\bno interview steps\b|(?:\bnot|n['’]t)(?: \w+)? (?:stated?|described?|list|named?|give|say)\b|\bform asks\b/i;

/** True when a company names at least one of its hiring steps. */
export const namesSteps = (c: Pick<Company, "process">) =>
  c.process.some((line) => !noStep.test(line) && (testsOf([line]).length > 0 || steps.some((re) => re.test(line))));

const words: Record<RoleKind, [one: string, more: string]> = {
  Internship: ["internship", "internships"],
  Graduate: ["graduate role", "graduate roles"],
  Thesis: ["thesis project", "thesis projects"],
};

/** A city without what stands behind it in brackets: "Zurich (Rüschlikon)" is Zurich. */
const bare = (city: string) => city.replace(/\s*\([^)]*\)/g, "").trim();

/** The parts that are there. */
const only = (...parts: (string | false | null)[]) => parts.filter((p): p is string => !!p);

/** What's left when a page has none of the parts. */
const link = (n: number) => `a link to ${n === 1 ? "the" : "each"} posting`;

/** "3 internships and 1 thesis project". */
const count = (items: Item[]) =>
  list(
    kinds
      .map((k) => ({ k, n: items.filter((x) => x.kind === k).length }))
      .filter(({ n }) => n > 0)
      .map(({ k, n }) => `${n} ${words[k][n === 1 ? 0 : 1]}`),
  );

/** " in Germany" for a company with a page per country, " in Leeds" for one with more pages in a country (Lloyds),
 * and nothing for a company with one page. */
function placeOf(c: Company): string {
  const pages = companies.filter((x) => companyOf(x.name) === companyOf(c.name));
  if (pages.length === 1) return "";
  if (pages.filter((x) => x.country === c.country).length > 1) return ` in ${c.city}`;
  const country = countries.find((k) => k.code === c.country);
  return country ? ` in ${titleName(country)}` : "";
}

/** "Optiver internships in the Netherlands 2027: hiring process and re-apply rule". The company and the kind of role
 * are what people type. A page without roles has no kind and no year. */
export function companyTitle(c: Company, now: string): string {
  const what = list(kinds.filter((k) => c.roles.some((r) => r.kind === k)).map((k) => words[k][1]));
  const has = only(namesSteps(c) && "hiring process", reapplyOn(c) && "re-apply rule");
  return `${companyOf(c.name)}${what && ` ${what}`}${placeOf(c)}${what && ` ${summerYear(now)}`}${has.length ? `: ${list(has)}` : ""}`;
}

/** What is open at a company, then what else its page has. `mine` is the company's items from buildItems. */
export function companyText(c: Company, mine: Item[]): string {
  const at = `at ${companyOf(c.name)}${placeOf(c)}`;
  const open = mine.filter(isOpen);
  const soon = mine.filter((x) => x.status === "soon");
  const now = open.length
    ? `${count(open)} open ${at}.`
    : soon.length
      ? `${count(soon)} opening soon ${at}. Nothing on the list is open there yet.`
      : `Nothing on the list is open ${at} right now.`;
  const has = only(namesSteps(c) && "the hiring steps", mine.some((x) => x.pay) && "the pay it names", reapplyOn(c) && "what it says about applying again after a rejection");
  if (has.length) return `${now} Read ${list(has)}, from the company's own pages, with the date checked.`;
  // without steps, pay or a rule the description was too short to say anything, so it names the alerts, and the
  // roles too while that stays under the 160 characters search engines show
  const name = companyOf(c.name);
  if (!open.length && !soon.length) return `${now} Get an alert when ${name} posts a new tech internship or graduate role.`;
  const end = ` With ${link(open.length || soon.length)} and alerts for new roles at ${name}.`;
  const titles = [...new Set((open.length ? open : soon).map((x) => x.title))];
  const named = ` ${titles.length > 2 ? `Among them: ${list(titles.slice(0, 2))}` : list(titles)}.`;
  return `${now}${named}${end}`.length <= 160 ? `${now}${named}${end}` : `${now}${end}`;
}

/** What a company's page has that the page of one of its roles doesn't. The sources and the alerts are always there. */
export function companyMore(c: Company, pay: boolean): string {
  return list(only(namesSteps(c) && "how it hires in general", pay && "the pay it names", c.reports.length > 0 && "what candidates reported", "my sources", "alerts for new roles"));
}

/** The text of the share button on a company's page. */
export function companyShare(c: Company, open: number): string {
  const has = only(open > 0 && `${open} open tech ${open === 1 ? "role" : "roles"}`, namesSteps(c) && "the hiring steps", reapplyOn(c) && "the re-apply rule");
  return `${companyOf(c.name)} (${bare(c.city)})${has.length ? `: ${list(has)}` : ""} on internradar.`;
}

/** "Software Engineer Intern at Citadel, London". A title that already names the place doesn't get it twice. */
export function roleTitle(x: Item): string {
  const place = bare(x.city);
  const there = !place || `-${slugOf(x.title)}-`.includes(`-${slugOf(place)}-`);
  return `${x.title} at ${companyOf(x.company)}${there ? "" : `, ${place}`}`;
}

/** When a role closes, which role it is and where, then its process. A role straight from the job board has none of
 * its own: there it says what the page has from the company. */
export function roleText(x: Item, c: Company, process: string | undefined): string {
  const name = companyOf(x.company);
  const place = x.city.includes(x.countryName) ? x.city : `${x.city}, ${x.countryName}`;
  const has = only(namesSteps(c) && `how ${name} hires`, x.reapply && "its rule on applying again");
  const own = process ? ` Process: ${process.replace(/[.\s]+$/, "")}.` : " The posting doesn't describe the process.";
  const more = has.length ? ` Also on the page: ${list(has)}.` : " With the link to the posting.";
  return `${x.when}. ${x.title} at ${name}, ${place}.${x.auto ? more : own}`;
}

/** The end of a list page's description: "with the deadlines, hiring steps and re-apply rules they give". They are the
 * companies of these roles, and a part is only there when one of them gives it. */
export function given(items: Item[]): string {
  const slugs = new Set(items.map((x) => x.slug));
  const here = companies.filter((c) => slugs.has(c.slug));
  const has = only(items.some((x) => x.closes) && "deadlines", here.some(namesSteps) && "hiring steps", here.some((c) => reapplyOn(c)) && "re-apply rules");
  if (!has.length) return `with ${link(items.length)}`;
  return `with the ${list(has)} ${companyCount(items.map((x) => x.company)) === 1 ? "it gives" : "they give"}`;
}

/** The line after it on the page: deadlines come first, if there are any. */
export const order = (items: Item[]) => (items.some((x) => x.closes) ? "Deadlines first, the rest is on the company pages." : "The rest is on the company pages.");
