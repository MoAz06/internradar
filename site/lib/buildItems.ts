import { companies, countries } from "../data/companies.ts";
import { fuzzyDate, live, stale, today } from "./live.ts";
import { shortKey, type Item } from "./items.ts";
import { historyStart, roleHistory } from "../data/history.ts";
import { payFor } from "../data/pay.ts";
import { companyNoSponsor, languagesOf, levelsOf, needsClearance, needsWorkRights, relocationLines } from "./eligibility.ts";
import { opened } from "../data/opened.ts";
import { testsOf } from "./tests.ts";
import type { ReapplyRule } from "../data/reapply.ts";
import { ruleFor } from "./reapply.ts";

/** The company's step that says most in one line: the first about a test or an interview, else the first that
 * says anything. "You apply online" alone tells a student little. */
export function companyStep(lines: string[]): string {
  const said = lines.filter((p) => !/not (described|stated)/i.test(p));
  const line = said.find((p) => /interview|assess|test|coding|exercise|hirevue|case|screening|call/i.test(p)) ?? said[0] ?? "";
  // on its own the line has nothing before it: "Then you have a call" becomes "You have a call"
  return line.replace(/^(?:then|next),?\s+(\w)/i, (_, c: string) => c.toUpperCase());
}

/** "a year", "8 months", "30 days", "next season", "test once", or the label the rule brings itself. */
function tagOf(r: ReapplyRule): string {
  if (r.tag) return r.tag;
  if (r.group === "test") return "test once";
  if (r.group === "season") return "next season";
  if (r.waitMonths) return r.waitMonths === 12 ? "a year" : `${r.waitMonths} months`;
  if (r.waitDays) return `${r.waitDays} days`;
  return "a waiting time";
}

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}

/** The line, unless it's empty or says "Not stated". */
const said = (s?: string) => (s && !/^not stated/i.test(s) ? s : null);

/** Every role, with its status as of the build date, sorted the way the list shows it:
 * open roles by deadline (soonest first), the ones without a deadline after those with the newest on top, then the ones opening soon, then closed. */
let cache: { now: string; items: Item[] } | null = null;

export function buildItems(now = today()): Item[] {
  // every page asks for the list; the roles are the same all build long, so it is computed once a day
  if (cache?.now === now) return [...cache.items];
  const items: Item[] = [];
  const seen = new Set<string>();
  for (const c of companies) {
    const countryName = countries.find((k) => k.code === c.country)?.name ?? c.country;
    const rule = ruleFor(c);
    c.roles.forEach((r) => {
      const l = live(r, now);
      const open = l.status === "open" || l.status === "rolling";
      const daysLeft = open && r.closes ? daysBetween(now, r.closes) : null;
      let when = l.short;
      if (daysLeft !== null) {
        when =
          daysLeft <= 0 ? "Closes today" : daysLeft === 1 ? "Closes tomorrow" : daysLeft <= 14 ? `Closes in ${daysLeft} days` : `Open until ${fuzzyDate(r.closes!)}`;
      } else if (l.status === "open") {
        when = "Open, no deadline listed";
      } else if (l.status === "rolling") {
        when = "Rolling, apply early";
      }
      // stable across data edits, so saved stars keep pointing at the same role
      let id = `${c.slug}|${r.title}|${r.source}`;
      while (seen.has(id)) id += "+";
      seen.add(id);
      const added = roleHistory[id]?.added ?? now;
      const strict = rule && rule.group !== "welcome" && (!rule.only || rule.only === r.kind) ? rule : undefined;
      const companyLines = [...(c.pay ?? []), ...(c.notes ?? [])];
      items.push({
        id,
        added,
        fresh: added > historyStart && daysBetween(added, now) <= 7,
        key: shortKey(id),
        company: c.name,
        slug: c.slug,
        city: r.city ?? c.city,
        country: r.country ?? c.country,
        countryName: r.country ? (countries.find((k) => k.code === r.country)?.name ?? r.country) : countryName,
        title: r.title,
        kind: r.kind,
        field: r.field,
        status: l.status,
        when,
        urgent: daysLeft !== null && daysLeft <= 7,
        daysLeft,
        start: r.start,
        opens: r.opens,
        closes: r.closes,
        process: r.process,
        // the role's own rule; a role straight from the job board has none, so the company's line, which covers every role;
        // else the company's rule from /reapply/ when it counts for this kind of role (an aside is no rule)
        reapply: said(r.reapply) ?? (r.auto ? said(c.reapply) : null) ?? (rule && !rule.aside && (!rule.only || rule.only === r.kind) ? rule.rule : null),
        source: r.source,
        checked: r.checked,
        old: stale(r.checked, now),
        pay: payFor(c.slug, r.title, r.kind),
        levels: levelsOf(r.eligibility, r.title),
        // the role's own line, or a line on the company that says it sponsors no early careers role of this kind
        workRights: needsWorkRights(r.eligibility) || !!r.workRights || companyNoSponsor(companyLines, r.kind),
        clearance: needsClearance(r.eligibility, companyLines, r.kind),
        relocation: relocationLines(companyLines, r.kind).length > 0,
        // the day the job board says it went up; only boards that say so
        ...(opened[r.source] ? { posted: opened[r.source] } : {}),
        languages: r.language ? [...new Set([...languagesOf(r.eligibility), r.language])] : languagesOf(r.eligibility),
        auto: !!r.auto,
        reviewed: !!r.auto && !!r.reviewed,
        tests: testsOf([...c.process, r.process ?? ""]),
        // the role's own line, else the company's first step that says something; the list shows one line of it
        how: (!r.auto && r.process && !/^not stated/i.test(r.process) ? r.process : companyStep(c.process))
          .replace(/\s+/g, " ")
          .trim(),
        reapplyTag: strict ? tagOf(strict) : "",
        reapplyRule: strict?.rule ?? "",
      });
    });
  }
  const rank = (x: Item) => (x.status === "open" || x.status === "rolling" ? 0 : x.status === "soon" ? 1 : 2);
  const newest = (a: Item, b: Item) => (rank(a) === 0 && a.daysLeft === null ? b.added.localeCompare(a.added) : 0);
  return items.sort((a, b) => rank(a) - rank(b) || (a.daysLeft ?? 9999) - (b.daysLeft ?? 9999) || newest(a, b) || a.company.localeCompare(b.company));
}
