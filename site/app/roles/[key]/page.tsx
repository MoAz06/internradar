import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "@/components/Link";
import { notFound } from "next/navigation";
import Section from "@/components/Section";
import NewTab from "@/components/NewTab";
import AddToCalendar from "@/components/AddToCalendar";
import CountryLink from "@/components/CountryLink";
import JsonLd from "@/components/JsonLd";
import MondayBox, { MondayLink } from "@/components/MondayBox";
import { breadcrumbs } from "@/lib/schema";
import SaveButton from "@/components/SaveButton";
import ShareButton from "@/components/ShareButton";
import Icon from "@/components/Icon";
import { aboutMonth, type Salary } from "@/data/pay";
import { eventsFor } from "@/lib/ics";
import { longDate, stripProtocol } from "@/lib/format";
import { reportUrl, roleHref, shortWhen } from "@/lib/items";
import { inCountry, placePagesFor, whatWords } from "@/lib/landing";
import { rolePages } from "@/lib/rolePages";
import { og } from "@/lib/og";
import { shareUrl } from "@/lib/share";
import { toolLinks } from "@/lib/testPages";
import { toolWords } from "@/lib/tests";
import { companyMore, roleText, roleTitle } from "@/lib/titles";
import { relocationLines } from "@/lib/eligibility";
import { ruleFor } from "@/lib/reapply";

type Params = { key: string };

export const dynamicParams = false;

export function generateStaticParams(): Params[] {
  return rolePages().map((p) => ({ key: p.item.key }));
}

const page = (key: string) => rolePages().find((p) => p.item.key === key);
const stated = (s?: string) => (s && !/^not stated/i.test(s) ? s : undefined);

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { key } = await params;
  const p = page(key);
  if (!p) return {};
  const { item: x, company: c } = p;
  const title = roleTitle(x);
  const text = roleText(x, c, stated(x.process));
  return {
    title,
    description: text,
    // a closed role stays reachable from old links, but search engines shouldn't send people to it
    robots: x.status === "closed" ? { index: false } : undefined,
    ...og(title, text, c.slug, roleHref(key)),
  };
}

/** "That works out to about £18,850 a month." for a yearly or weekly figure. */
function perMonth(s: Salary | undefined): string | undefined {
  const m = aboutMonth(s)?.slice(2);
  if (!m) return undefined;
  return m.endsWith("+") ? `That works out to about ${m.slice(0, -1)} a month or more.` : `That works out to about ${m} a month.`;
}

/** Who a company's rule on applying again is for. */
const forWhom = { Internship: "all its internships", Graduate: "all its graduate roles", Thesis: "all its thesis roles" } as const;

/** The facts the page lists, in order, without the ones we don't have. */
function factsOf(p: NonNullable<ReturnType<typeof page>>): [string, ReactNode][] {
  const { item: x, role: r, company: c } = p;
  // a role without a rule of its own gets the company's rule from /reapply/, so it says where that comes from
  const rule = ruleFor(c);
  const reapply =
    x.reapply && rule && !rule.aside && x.reapply === rule.rule ? (
      <>
        {x.reapply}
        <span className="mt-1 block font-sans text-[14px] text-muted">
          {rule.company} gives this rule for {rule.only ? forWhom[rule.only] : "all its roles"}.{" "}
          {/* a plain link, so the browser itself opens /reapply/ at the row */}
          <a href={`/reapply/#${rule.slug}`} className="link">
            Quote and source
          </a>
        </span>
      </>
    ) : (
      x.reapply
    );
  const facts: [string, ReactNode][] = [
    ["Type", `${r.kind}, ${r.field}`],
    ["Posted", x.posted ? `The job board says it went up on ${longDate(x.posted)}.` : undefined],
    ["Start", stated(r.start)],
    ["Duration", stated(r.duration)],
    ["Pay", x.pay && [x.pay.label.replace(/\.?$/, "."), perMonth(x.pay.salary)].filter(Boolean).join(" ")],
    ["Who can apply", stated(r.eligibility) ?? (r.auto ? "On the posting." : undefined)],
    ["Language", r.language && `The posting is in ${r.language}.`],
    ["Visa", x.workRights ? "The posting or the company's own page asks for the right to work there already, or says it doesn't sponsor visas." : undefined],
    ["Clearance", x.clearance ? "The posting or the company's own page says you need a security clearance, or must be able to get one." : undefined],
    ["Moving", x.relocation ? relocationLines([...(c.pay ?? []), ...(c.notes ?? [])], r.kind).join(" ") : undefined],
    ["Online rounds", x.tests.length ? `${c.name} names ${x.tests.map(toolWords).join(" and ")} in its hiring steps.` : undefined],
    ["Applications", stated(r.applications)],
    // a role straight from the job board: the company's own description, which covers all its roles
    ["Hiring process", stated(r.process) ?? (r.auto ? `How ${c.name} describes it for all roles: ${c.process.join(" ")}` : "The posting doesn't describe it.")],
    ["Re-apply rule", reapply],
  ];
  return facts.filter((f) => !!f[1]);
}

export default async function RolePage({ params }: { params: Promise<Params> }) {
  const { key } = await params;
  const p = page(key);
  if (!p) notFound();
  const { item: x, role: r, company: c } = p;
  const open = x.status === "open" || x.status === "rolling";
  const tone = x.status === "closed" ? "text-closed" : x.status === "soon" || x.urgent ? "text-soon" : "text-signal";
  const exact = r.closes && open ? `Last day to apply: ${longDate(r.closes)}.` : r.opens && x.status === "soon" ? `Applications open ${/^\d{4}-\d{2}-\d{2}$/.test(r.opens) ? longDate(r.opens) : r.opens}.` : "";
  const others = rolePages()
    .filter((o) => o.company.slug === c.slug && o.item.key !== key)
    .sort((a, b) => Number(a.item.status === "closed") - Number(b.item.status === "closed"));
  const facts = factsOf(p);
  const tools = toolLinks(x.tests);
  // the city page comes before the country page; the graduate pages after the field ones
  const places = placePagesFor(x).sort((a, b) => Number(a.what === "Graduate") - Number(b.what === "Graduate") || Number(a.kind === "country") - Number(b.kind === "country"));

  return (
    <Section className="pt-6 pb-16 sm:pt-8">
      <JsonLd
        data={breadcrumbs([
          { name: "internradar", path: "/" },
          { name: "Companies", path: "/companies/" },
          { name: c.name, path: `/companies/${c.slug}/` },
          { name: r.title, path: roleHref(x.key) },
        ])}
      />
      <div className="max-w-[720px]">
        <p className="font-sans text-[14px] text-muted">
          <Link href={`/companies/${c.slug}/`} className="link font-semibold">
            {c.name}
          </Link>{" "}
          · {x.city}, <CountryLink code={x.country} name={x.countryName} />
        </p>
        <h1 className="mt-1.5 text-[26px] leading-tight font-bold text-balance sm:text-[34px]">{r.title}</h1>
        <p className={`mt-2 font-sans text-[16px] font-semibold ${tone}`}>
          {x.when}
          {exact && <span className="font-normal text-muted"> · {exact}</span>}
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <a
            href={r.source}
            target="_blank"
            rel="noreferrer"
            className="mono inline-flex h-11 items-center gap-1.5 rounded-[2px] bg-ink px-4 text-[12px] font-semibold tracking-[0.06em] uppercase text-bg hover:opacity-90"
            data-track="posting-role-page"
          >
            {open ? "Apply on company site" : "Open posting"}
            <Icon name="ext" className="h-3.5 w-3.5" />
            <NewTab />
          </a>
          <SaveButton id={x.id} label={`${r.title} at ${c.name}`} />
          <ShareButton
            title={`${r.title} at ${c.name}`}
            text={`${c.name} — ${r.title} (${x.city}). ${x.when}${x.pay ? ` · ${x.pay.short}` : ""}`}
            path={roleHref(x.key)}
          />
          <AddToCalendar events={eventsFor([x])} file={`/cal/${x.key}.ics`} className="font-sans text-[14px]" />
        </div>
        <MondayLink className="sm:hidden" />

        <dl className="mt-7 border-t-2 border-ink">
          {facts.map(([k, v]) => (
              <div key={k} className="grid gap-x-6 gap-y-0.5 border-b border-line py-3 sm:grid-cols-[150px_1fr]">
                <dt className="font-sans text-[13px] font-semibold text-muted">{k}</dt>
                <dd className="text-[17px] leading-[1.55]">{v}</dd>
              </div>
            ))}
        </dl>
        <p className="mt-3 font-sans text-[13px] text-muted">
          From{" "}
          <a href={r.source} target="_blank" rel="noreferrer" className="link">
            {stripProtocol(r.source).split("/")[0]}
            <NewTab />
          </a>
          , {r.auto ? `added from the job board on ${longDate(r.checked)}, not checked by hand yet` : `checked ${longDate(r.checked)}`}.
          Dates and rules can change, so check the posting before you apply.{" "}
          <a href={reportUrl(x)} target="_blank" rel="noreferrer" className="underline underline-offset-2">
            Something wrong?
            <NewTab />
          </a>
        </p>

        <p className="mt-6 text-[17px] leading-[1.6]">
          More on the{" "}
          <Link href={`/companies/${c.slug}/`} className="link font-semibold">
            {c.name} page
          </Link>
          : {companyMore(c, !!x.pay || others.some((o) => o.item.pay))}.
        </p>
        <p className="mt-3 text-[17px] leading-[1.6]">
          Applied for this one?{" "}
          <Link href={shareUrl(c.slug, r.title)} className="link" data-track="share-from-role">
            Tell the next person how it went
          </Link>
          . It takes a minute.
        </p>

        {places.length > 0 && (
          <p className="mt-3 text-[17px] leading-[1.6]">
            More like this:{" "}
            {places.map((pl, i) => (
              <span key={pl.path}>
                {i > 0 && " · "}
                <Link href={pl.path} className="link">
                  {whatWords(pl)} in {pl.kind === "country" ? inCountry(pl.placeName) : pl.placeName}
                </Link>
              </span>
            ))}
            .
          </p>
        )}

        {tools.length > 0 && (
          <p className="mt-3 text-[17px] leading-[1.6]">
            Other companies that name the same test:{" "}
            {tools.map((t, i) => (
              <span key={t.path}>
                {i > 0 && " · "}
                <Link href={t.path} className="link">
                  {t.name}
                </Link>
              </span>
            ))}
            .
          </p>
        )}

        <MondayBox id="role-email" anchor edition={x.countryName} className="mt-8" />

        {others.length > 0 && (
          <>
            <h2 className="mt-8 border-t-2 border-ink pt-3 text-[13px] font-bold text-accent">More roles at {c.name}</h2>
            <ul className="mt-1">
              {others.slice(0, 8).map((o) => (
                <li key={o.item.key} className="border-b border-line">
                  <Link href={roleHref(o.item.key)} className="flex items-baseline gap-3 py-2.5 hover:bg-raised/50">
                    <span className="min-w-0 flex-1 text-[16px]">{o.item.title}</span>
                    <span className="shrink-0 font-sans text-[13px] whitespace-nowrap text-muted tabular-nums">{shortWhen(o.item)}</span>
                  </Link>
                </li>
              ))}
            </ul>
            {others.length > 8 && (
              <p className="mt-2 font-sans text-[14px]">
                <Link href={`/companies/${c.slug}/`} className="link">
                  All {others.length + 1} roles at {c.name}
                </Link>
              </p>
            )}
          </>
        )}
      </div>
    </Section>
  );
}
