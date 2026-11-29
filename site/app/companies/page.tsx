import type { Metadata } from "next";
import Link from "next/link";
import Section from "@/components/Section";
import CompanyDirectory, { type DirectoryCountry } from "@/components/CompanyDirectory";
import { companies, countries } from "@/data/companies";
import { live } from "@/lib/live";
import { og } from "@/lib/og";
import { totalCompanies } from "@/lib/totals";
import { cityPages, fieldPages, fieldTitle } from "@/lib/landing";

export const metadata: Metadata = {
  title: "All companies",
  description: "Every company on internradar, by country, with its open roles and hiring process.",
  ...og("All companies on internradar", "Every company on internradar, by country, with its open roles and hiring process.", "companies", "/companies/"),
};

export default function Companies() {
  const groups: DirectoryCountry[] = countries
    .map((k) => {
      const here = [...companies.filter((c) => c.country === k.code)]
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((c) => {
          const statuses = c.roles.map((r) => live(r).status);
          return {
            slug: c.slug,
            name: c.name,
            city: c.city,
            total: c.roles.length,
            open: statuses.filter((s) => s === "open" || s === "rolling").length,
            soon: statuses.filter((s) => s === "soon").length,
          };
        });
      return { code: k.code, slug: k.slug, name: k.name, companies: here };
    })
    .filter((k) => k.companies.length > 0);

  return (
    <>
      <Section className="pt-8 pb-6 sm:pt-10">
        <h1 className="font-display text-[28px] leading-tight font-bold sm:text-[38px]">All companies</h1>
        <p className="mt-2 max-w-[760px] font-serif text-[16.5px] leading-[1.55] text-muted">
          {`${totalCompanies} companies across ${groups.length} countries. A company that hires in more than one country has a page for each, ${companies.length} in all. Each page lists open roles, hiring steps, stated pay, re-apply rules and sources.`}
        </p>
      </Section>

      <Section className="pb-12">
        <CompanyDirectory groups={groups} />
      </Section>

      <Section className="pb-16">
        <div className="space-y-6 border-t-2 border-ink pt-5">
          <div id="fields" className="scroll-mt-16">
            <h2 className="mono text-[12px] font-semibold tracking-[0.06em] uppercase text-accent">Browse by field</h2>
            <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1.5 font-sans text-[14.5px]">
              {fieldPages().map((p) => (
                <Link key={p.slug} href={`/fields/${p.slug}/`} className="link inline-flex min-h-11 items-center">
                  {fieldTitle[p.field]}
                </Link>
              ))}
            </p>
          </div>
          <div id="cities" className="scroll-mt-16 border-t border-line pt-4">
            <h2 className="mono text-[12px] font-semibold tracking-[0.06em] uppercase text-accent">Browse by city</h2>
            <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 font-sans text-[14px]">
              {cityPages().map((p) => (
                <Link key={p.slug} href={`/cities/${p.slug}/`} className="link inline-flex min-h-11 items-center">
                  {p.city}
                </Link>
              ))}
            </p>
          </div>
        </div>
      </Section>
    </>
  );
}
