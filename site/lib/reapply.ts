import { companies } from "../data/companies.ts";
import type { Company } from "../data/types.ts";
import { reapplyRules, type ReapplyRule } from "../data/reapply.ts";
import { companyOf } from "./companyNames.ts";

const byCompany = new Map(reapplyRules.map((r) => [companyOf(companies.find((c) => c.slug === r.slug)?.name ?? r.company), r]));

/** What a company says about applying again, for one of its pages. It counts for all of them, like Google's for
 * Amsterdam, Munich and Zurich, except for the pages in `not`. */
export function ruleFor(c: { slug: string; name: string }): ReapplyRule | undefined {
  const rule = byCompany.get(companyOf(c.name));
  return rule?.not?.includes(c.slug) ? undefined : rule;
}

/** What a company's page says about applying again: its own line, else what the company says elsewhere if that counts
 * here too. "" when I found nothing. */
export const reapplyOn = (c: Company): string => (/^not stated/i.test(c.reapply) ? (ruleFor(c)?.rule ?? "") : c.reapply);
