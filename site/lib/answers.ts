import { companies, radar } from "../data/companies.ts";
import { reapplyRules } from "../data/reapply.ts";
import { buildItems } from "./buildItems.ts";
import { companyCount, companyOf } from "./companyNames.ts";
import { companyNoSponsor, relocationLines } from "./eligibility.ts";
import type { Item } from "./items.ts";
import { today, upcoming } from "./live.ts";

// The questions people ask a search box or a chatbot, each answered in one plain sentence from the night's data.
// The page /answers/ shows the sentences with the lists behind them, the same sentences go into its FAQ schema
// and into /llms.txt, so the three never disagree. Every "N companies" counts a company once, however many cities
// it is in; the lists on the page go by city.

export const isOpen = (x: Item) => x.status === "open" || x.status === "rolling";
export const list = (names: string[]) => (names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);

export type Pair = { id: string; q: string; a: string };

export function answers(now = today()) {
  const items = buildItems(now);
  const open = items.filter(isOpen);

  // pay: one line per company and title, the highest stated monthly figure first
  const seen = new Set<string>();
  const paid = open
    .filter((x) => x.pay?.month)
    .sort((a, b) => (b.pay!.month ?? 0) - (a.pay!.month ?? 0))
    .filter((x) => !seen.has(`${x.slug}|${x.title}`) && seen.add(`${x.slug}|${x.title}`))
    .slice(0, 12);
  const withPay = companyCount(open.filter((x) => x.pay).map((x) => x.company));

  // re-apply rules, by what they mean for you
  const wait = reapplyRules.filter((r) => r.group === "wait").sort((a, b) => (b.waitMonths ?? 0) - (a.waitMonths ?? 0));
  const season = reapplyRules.filter((r) => r.group === "season");
  const test = reapplyRules.filter((r) => r.group === "test");
  // a few there have no rule of their own, or nothing on what happens after a rejection
  const welcome = reapplyRules.filter((r) => r.group === "welcome" && !/^no rule|nothing on what happens/i.test(r.rule));

  // online tests: which companies name which tool
  const byTool = new Map<string, Set<string>>();
  for (const x of items) for (const t of x.tests) byTool.set(t, (byTool.get(t) ?? new Set()).add(companyOf(x.company)));
  const tools = [...byTool].sort((a, b) => b[1].size - a[1].size);
  const naming = companyCount(items.filter((x) => x.tests.length).map((x) => x.company));

  const next = upcoming(radar, now).slice(0, 10);
  const week = open.filter((x) => x.daysLeft !== null && x.daysLeft >= 0 && x.daysLeft <= 7).sort((a, b) => (a.closes ?? "").localeCompare(b.closes ?? ""));

  // the right to work: the roles that ask for it, and the companies whose own page says they sponsor no early careers role
  const rights = open.filter((x) => x.workRights);
  const rightsBy = [...rights.reduce((m, x) => m.set(x.countryName, (m.get(x.countryName) ?? 0) + 1), new Map<string, number>())].sort((a, b) => b[1] - a[1]);
  const lines = (c: (typeof companies)[number]) => [...(c.pay ?? []), ...(c.notes ?? [])];
  const noSponsor = companies
    .filter((c) => companyNoSponsor(lines(c), "Internship") || companyNoSponsor(lines(c), "Graduate"))
    .sort((a, b) => a.name.localeCompare(b.name) || a.city.localeCompare(b.city));

  // help with moving or housing: the company's own line about it
  const moving = companies
    .map((c) => ({ c, said: [...new Set([...relocationLines(lines(c), "Internship"), ...relocationLines(lines(c), "Graduate")])] }))
    .filter((m) => m.said.length > 0)
    .sort((a, b) => a.c.name.localeCompare(b.c.name) || a.c.city.localeCompare(b.c.city));

  // languages other than English, by how many open roles ask for them
  const languages = [...open.reduce((m, x) => x.languages.reduce((mm, l) => mm.set(l, (mm.get(l) ?? 0) + 1), m), new Map<string, number>())].sort((a, b) => b[1] - a[1]);
  const asking = (l: string) => [...new Set(open.filter((x) => x.languages.includes(l)).map((x) => x.company))].sort();
  const askingTotal = languages.reduce((n, [, k]) => n + k, 0);

  // thesis and working-student roles, by company
  const byCompany = (sel: Item[]) =>
    [...sel.reduce((m, x) => m.set(x.slug, { company: x.company, city: x.city, n: (m.get(x.slug)?.n ?? 0) + 1 }), new Map<string, { company: string; city: string; n: number }>())].sort(
      (a, b) => b[1].n - a[1].n || a[1].company.localeCompare(b[1].company),
    );
  const thesis = byCompany(open.filter((x) => x.kind === "Thesis"));
  const thesisTotal = thesis.reduce((n, [, v]) => n + v.n, 0);
  const studentJobs = byCompany(open.filter((x) => /werkstudent|working student|student worker|student job|extracurricular internship/i.test(x.title)));
  const studentTotal = studentJobs.reduce((n, [, v]) => n + v.n, 0);

  const pairs: Pair[] = [
    {
      id: "pay",
      q: "Which tech internships in Europe pay the most?",
      a: paid[0]
        ? `Of the ${withPay} companies that state pay for a role that is open now, ${paid[0].company} states the most: ${paid[0].pay!.label.replace(/\.?$/, "")} for its ${paid[0].title} in ${paid[0].city}, about ${paid[0].pay!.short.replace(/^≈ /, "")}.`
        : "No open role states its pay right now.",
    },
    {
      id: "reapply",
      q: "Can you apply again after a rejection?",
      a: `Usually, but ${wait.length + season.length + test.length} companies limit it on their own pages: ${wait.length} make you wait a set time${
        wait[0]?.waitMonths ? ` (up to ${wait[0].waitMonths} months)` : ""
      }, ${season.length} give you one go per season or year, and ${test.length} ${test.length === 1 ? "lets you take its" : "let you take their"} online test only once. ${welcome.length} say outright that you can apply again.`,
    },
    {
      id: "tests",
      q: "Which online tests do the companies use?",
      a: `${naming} companies name the test in their own hiring steps.${tools.length > 0 ? ` ${tools[0][0]} is named most, by ${tools[0][1].size} companies.` : ""}`,
    },
    {
      id: "opening",
      q: "Which programmes open next?",
      a: next.length > 0 ? `${next[0].company} is next, ${next[0].opens}.` : "Nothing is marked as opening soon.",
    },
    {
      id: "closing",
      q: "Which internships close this week?",
      a: `${week.length} open ${week.length === 1 ? "role closes" : "roles close"} in the next seven days.`,
    },
    {
      id: "visa",
      q: "Which companies ask for the right to work already?",
      a: `${rights.length} open roles say on the posting or the company page that you need the right to work there already, or that the company doesn't sponsor visas${
        rightsBy[0] ? `, most of them in ${list(rightsBy.slice(0, 3).map(([k, n]) => `${k} (${n})`))}` : ""
      }. ${companyCount(noSponsor.map((c) => c.name))} companies say it on their own page for every early careers role.`,
    },
    {
      id: "moving",
      q: "Which companies help with moving or housing?",
      a: `${companyCount(moving.map((m) => m.c.name))} companies name help with moving or a place to live on their own pages: a relocation budget, a flat for the first weeks or the rent covered.`,
    },
    {
      id: "languages",
      q: "Do you need Dutch, German or French for an internship there?",
      a: `Most postings on the list are in English and ask for nothing else. ${askingTotal} open roles do ask for another language on the posting itself${
        languages[0] ? `, ${languages[0][0]} most often (${languages[0][1]} roles)` : ""
      }.`,
    },
    {
      id: "thesis",
      q: "Which companies offer a thesis project?",
      a: `${thesisTotal} open roles are thesis projects, a master's thesis or a final project done inside the company, at ${companyCount(thesis.map(([, v]) => v.company))} companies.`,
    },
    {
      id: "working-student",
      q: "Which companies have working-student jobs?",
      a: `A working student job (Werkstudent in Germany) runs alongside your studies, usually 10 to 20 hours a week during the semester. ${studentTotal} open roles on the list are one, at ${companyCount(studentJobs.map(([, v]) => v.company))} companies.`,
    },
  ];

  return { now, open, pairs, paid, withPay, wait, season, test, welcome, tools, naming, next, week, rights, rightsBy, noSponsor, moving, languages, asking, thesis, studentJobs };
}

/** The questions and their one-sentence answers as a FAQPage, for search engines. */
export function faqSchema(pairs: Pair[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: pairs.map((p) => ({ "@type": "Question", name: p.q, acceptedAnswer: { "@type": "Answer", text: p.a } })),
  };
}
