import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Section from "@/components/Section";
import RoleList from "@/components/RoleList";
import JsonLd from "@/components/JsonLd";
import ToolCompanies from "@/components/ToolCompanies";
import { roleHref } from "@/lib/items";
import { og } from "@/lib/og";
import { breadcrumbs, itemList } from "@/lib/schema";
import { toolPages, type ToolPage } from "@/lib/testPages";

// One page per online test that two companies or more name: what each of them says about it, and their open roles.

export const dynamicParams = false;

const ownPages = () => toolPages().filter((p): p is ToolPage & { path: string } => p.path !== null);

export function generateStaticParams() {
  return ownPages().map((p) => ({ tool: p.slug }));
}

const titleOf = (p: ToolPage) => `Which tech companies in Europe use ${p.name}?`;

const describe = (p: ToolPage) =>
  `${p.companies.length} companies that hire tech interns and graduates in Europe name ${p.name} in their own hiring steps. Here is what each one says about it, with its rule on applying again if it has one${
    p.open.length === 0 ? "" : `, and the ${p.open.length === 1 ? "open role" : `${p.open.length} open roles`} with ${p.name} in the steps`
  }.`;

export async function generateMetadata({ params }: { params: Promise<{ tool: string }> }): Promise<Metadata> {
  const { tool } = await params;
  const p = ownPages().find((x) => x.slug === tool);
  if (!p) return {};
  return { title: titleOf(p), description: describe(p), alternates: { canonical: p.path }, ...og(titleOf(p), describe(p), "stats", p.path) };
}

export default async function ToolPageView({ params }: { params: Promise<{ tool: string }> }) {
  const { tool } = await params;
  const p = ownPages().find((x) => x.slug === tool);
  if (!p) notFound();
  const others = ownPages().filter((x) => x.slug !== p.slug);
  return (
    <Section className="pt-8 pb-16 sm:pt-10">
      <JsonLd
        data={breadcrumbs([
          { name: "internradar", path: "/" },
          { name: "Online tests", path: "/tests/" },
          { name: p.name, path: p.path },
        ])}
      />
      <JsonLd data={itemList(`Open roles with ${p.name} in the hiring steps`, p.open.map((x) => roleHref(x.key)))} />
      <p className="text-[14px] font-bold text-accent">Online tests</p>
      <h1 className="mt-1 text-[28px] leading-tight font-bold sm:text-[40px]">{titleOf(p)}</h1>
      <p className="mt-3 max-w-[720px] text-[17px] leading-[1.6] text-muted">
        {describe(p)} A company that names no tool can still give you a test.
      </p>

      <div className="mt-7 grid grid-cols-1 gap-8 border-t-2 border-ink pt-4 lg:grid-cols-2 lg:gap-0">
        <div className="lg:border-r lg:border-line lg:pr-7">
          <h2 className="text-[20px] font-bold">What they say ({p.companies.length})</h2>
          <ToolCompanies rows={p.companies} />
        </div>
        <div className="lg:pl-7">
          <h2 className="text-[20px] font-bold">Open now ({p.open.length})</h2>
          <RoleList list={p.open} empty="Nothing open at these companies right now." />
          {p.open.length > 0 && (
            <Link href={`/?test=${p.slug}`} className="link inline-flex min-h-11 items-center text-[15px]">
              The same roles on the front page, with filters
            </Link>
          )}

          <div className="mt-7 border border-line bg-surface px-4 py-3.5">
            <h2 className="text-[18px] font-bold">Took this test?</h2>
            <p className="mt-1 text-[15px] leading-normal text-muted">
              Say at which company it was, how long it took and what came after. Never the questions themselves. It&apos;s
              anonymous and takes a minute, and the next person knows what to expect.
            </p>
            <Link href="/share/" className="link inline-flex min-h-11 items-center text-[15px]" data-track="share-from-test">
              Share how it went
            </Link>
          </div>

          <h2 className="mt-7 border-t border-ink pt-3 text-[20px] font-bold">Other tests</h2>
          <p className="mt-1 flex flex-wrap gap-x-4 text-[15px]">
            {others.map((x) => (
              <Link key={x.slug} href={x.path} className="link inline-flex min-h-11 items-center">
                {x.name}
              </Link>
            ))}
            <Link href="/tests/" className="link inline-flex min-h-11 items-center">
              All online tests
            </Link>
          </p>
        </div>
      </div>
    </Section>
  );
}
