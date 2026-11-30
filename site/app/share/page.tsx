import type { Metadata } from "next";
import Link from "@/components/Link";
import Section from "@/components/Section";
import NewTab from "@/components/NewTab";
import ShareTabs from "@/components/ShareTabs";
import type { FormCountry } from "@/components/ShareForm";
import { companies, countries, links } from "@/data/companies";
import { og } from "@/lib/og";

const blurb = "Went through a company's hiring process? Tell the next person how it went: the steps, how long each took, and the outcome.";

export const metadata: Metadata = {
  title: "Share your process",
  description: blurb,
  ...og("Share how your application went", blurb, "share", "/share/"),
};

export default function SharePage() {
  const total = companies.reduce((n, c) => n + c.reports.length, 0);
  const formCountries: FormCountry[] = [...countries]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((k) => ({
      code: k.code,
      name: k.name,
      companies: companies
        .filter((c) => c.country === k.code)
        .map((c) => ({ slug: c.slug, label: `${c.name}, ${c.city}`, roles: [...new Set(c.roles.map((r) => r.title))] }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    }))
    .filter((k) => k.companies.length > 0);
  return (
    <Section className="pt-8 pb-16 sm:pt-10">
      <div className="max-w-[680px]">
        <p className="mono text-[12px] font-semibold tracking-[0.06em] uppercase text-accent">
          Anonymous · Takes 60 seconds
        </p>
        <h1 className="mt-1.5 font-display text-[28px] leading-tight font-bold sm:text-[38px]">Share your process</h1>
        <p className="mt-2.5 font-serif text-[16.5px] leading-[1.55] text-muted">
          Help the next student know which online test to expect, how many weeks it took, and what came after. No account, no name required.
          {total > 0 ? ` So far ${total} ${total === 1 ? "person has" : "people have"} shared theirs.` : ""}
        </p>

        <div id="form" className="mt-6 border-t-2 border-ink pt-5">
          {links.shareEndpoint ? (
            <ShareTabs
              countries={formCountries}
              endpoint={links.shareEndpoint}
              siteKey={links.turnstileSiteKey}
              githubForm={links.shareProcess}
            />
          ) : (
            <>
              <p className="mt-1">
                <a
                  href={links.shareProcess}
                  target="_blank"
                  rel="noreferrer"
                  className="mono inline-flex h-11 items-center rounded-[2px] bg-ink px-5 text-[12px] font-semibold tracking-[0.06em] uppercase text-bg hover:opacity-90"
                  data-track="share-form"
                >
                  Open the form on GitHub
                  <NewTab />
                </a>
              </p>
              <p className="mt-3 text-[15px] leading-[1.55] text-muted">
                You need a GitHub account for now. I read every report before it goes on the company page, and I may shorten it.
              </p>
            </>
          )}
        </div>

        <section className="mt-10 rounded-[2px] border border-line bg-surface p-4.5">
          <h2 className="mono text-[12px] font-semibold tracking-[0.06em] uppercase text-muted">What not to include</h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 font-sans text-[13.5px] leading-[1.5] text-muted">
            <li>Describe the format and timing — please don&apos;t share exact test or interview questions.</li>
            <li>Leave out names of recruiters or interviewers.</li>
            <li>Reports are published anonymously; every submission is reviewed before going live.</li>
          </ul>
        </section>

        <p className="mt-6 font-sans text-[14px] text-muted">
          Looking for a company first?{" "}
          <Link href="/companies/" className="link font-medium">
            All companies
          </Link>
          .
        </p>
      </div>
    </Section>
  );
}
