import type { Metadata } from "next";
import Link from "next/link";
import Section from "@/components/Section";
import JsonLd from "@/components/JsonLd";
import ToolCompanies from "@/components/ToolCompanies";
import { list } from "@/lib/answers";
import { og } from "@/lib/og";
import { breadcrumbs } from "@/lib/schema";
import { toolPages } from "@/lib/testPages";
import { toolWords } from "@/lib/tests";

// Every online test and interview tool the companies name, most named first. A tool with its own page links to it;
// for the others, what the one company says is here.

const naming = () => new Set(toolPages().flatMap((p) => p.companies.map((c) => c.name))).size;

export function generateMetadata(): Metadata {
  const big = toolPages()
    .filter((p) => p.path)
    .map((p) => p.name);
  const title = `Online tests at tech companies in Europe: ${list(big)}`;
  const d = `${naming()} companies that hire tech interns and graduates in Europe name their online test or video interview: ${list(toolPages().map((p) => p.name))}. Who uses which, in the words of their own hiring steps.`;
  return { title, description: d, alternates: { canonical: "/tests/" }, ...og(title, d, "stats", "/tests/") };
}

export default function TestsPage() {
  const pages = toolPages();
  return (
    <Section className="pt-8 pb-16 sm:pt-10">
      <JsonLd data={breadcrumbs([{ name: "internradar", path: "/" }, { name: "Online tests", path: "/tests/" }])} />
      <h1 className="text-[28px] leading-tight font-bold sm:text-[40px]">Which online test do you get?</h1>
      <p className="mt-3 max-w-[720px] text-[17px] leading-[1.6] text-muted">
        {naming()}{" "}
        companies name the tool in their own hiring steps: a coding test, live coding or a recorded video
        interview. The others don&apos;t name one, and can still give you a test. If you took one,{" "}
        <Link href="/share/" className="link" data-track="share-from-tests">
          say which one it was
        </Link>
        . It&apos;s anonymous and takes a minute.
      </p>

      <div className="mt-8 max-w-[760px] space-y-8">
        {pages.map((p) => (
          <section key={p.slug} id={p.slug} className="scroll-mt-4 border-t-2 border-ink pt-3">
            <h2 className="text-[22px] leading-tight font-bold">
              {toolWords(p.name)}{" "}
              <span className="text-[16px] font-normal text-muted">
                ({p.companies.length} {p.companies.length === 1 ? "company" : "companies"})
              </span>
            </h2>
            {p.path ? (
              <>
                <p className="mt-2 text-[17px] leading-[1.6]">{list(p.companies.map((c) => c.name).sort((a, b) => a.localeCompare(b)))}.</p>
                <Link href={p.path} className="link inline-flex min-h-11 items-center text-[16px]">
                  What each one says about {p.name}, and {p.open.length === 1 ? "the open role" : `${p.open.length} open roles`}
                </Link>
              </>
            ) : (
              <ToolCompanies rows={p.companies} />
            )}
          </section>
        ))}
      </div>
    </Section>
  );
}
