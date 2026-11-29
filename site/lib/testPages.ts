// The pages about online tests. /tests/ has every tool a company names in its own hiring steps. A tool gets a page
// of its own once MIN companies name it, so no page only repeats one company's page.

import { companies } from "../data/companies.ts";
import { reapplyRules } from "../data/reapply.ts";
import { buildItems } from "./buildItems.ts";
import { companyOf } from "./companyNames.ts";
import type { Item } from "./items.ts";
import { today } from "./live.ts";
import { testTools, toolSlug } from "./tests.ts";

const MIN = 2;

export type ToolCompany = {
  name: string;
  /** Its hiring steps that name the tool. Offices with the same steps share one entry. */
  said: { lines: string[]; offices: { slug: string; city: string }[] }[];
  /** Its rule on applying again, when the re-apply page has one. */
  rule: string;
  /** Open roles with the tool in their hiring steps. */
  open: number;
};

export type ToolPage = {
  name: string;
  slug: string;
  /** The tool's own page, or null when too few companies name it. */
  path: string | null;
  companies: ToolCompany[];
  open: Item[];
};

let cache: { now: string; pages: ToolPage[] } | null = null;

/** Every tool that is named at least once, the one most companies name first. */
export function toolPages(now = today()): ToolPage[] {
  if (cache?.now === now) return cache.pages;
  const open = buildItems(now).filter((x) => x.status === "open" || x.status === "rolling");
  const nameOf = new Map(companies.map((c) => [c.slug, companyOf(c.name)]));
  const rules = new Map(reapplyRules.map((r) => [nameOf.get(r.slug), r.rule]));
  const pages = testTools
    .map(({ name, re }) => {
      const here = open.filter((x) => x.tests.includes(name));
      const byCompany = new Map<string, ToolCompany>();
      for (const c of companies) {
        const steps = c.process.filter((l) => re.test(l));
        // some companies only name it on one role
        const lines = steps.length ? steps : [...new Set(c.roles.map((r) => r.process ?? "").filter((l) => re.test(l)))];
        if (!lines.length) continue;
        const company = companyOf(c.name);
        const row = byCompany.get(company) ?? { name: company, said: [], rule: rules.get(company) ?? "", open: 0 };
        const same = row.said.find((s) => s.lines.join("\n") === lines.join("\n"));
        if (same) same.offices.push({ slug: c.slug, city: c.city });
        else row.said.push({ lines, offices: [{ slug: c.slug, city: c.city }] });
        row.open += here.filter((x) => x.slug === c.slug).length;
        byCompany.set(company, row);
      }
      const rows = [...byCompany.values()].sort((a, b) => b.open - a.open || a.name.localeCompare(b.name));
      const slug = toolSlug(name);
      return { name, slug, path: rows.length >= MIN ? `/tests/${slug}/` : null, companies: rows, open: here };
    })
    .filter((p) => p.companies.length > 0)
    .sort((a, b) => b.companies.length - a.companies.length || a.name.localeCompare(b.name));
  cache = { now, pages };
  return pages;
}

/** The tools with a page of their own that these names are, for the links on a role or company page. */
export const toolLinks = (names: string[]): { name: string; path: string }[] =>
  toolPages().flatMap((p) => (p.path && names.includes(p.name) ? [{ name: p.name, path: p.path }] : []));
