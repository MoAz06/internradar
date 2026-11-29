import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Section from "@/components/Section";
import Card from "@/components/Card";
import NewTab from "@/components/NewTab";
import { StatusLabel } from "@/components/Status";
import { companies, countries, links } from "@/data/companies";
import { longDate, stripProtocol } from "@/lib/format";
import { fuzzyDate, live, stale, today } from "@/lib/live";
import { og } from "@/lib/og";
import { reportUrl, roleHref } from "@/lib/items";
import { shareUrl } from "@/lib/share";
import { calendarLinks } from "@/lib/calendarLinks";
import type { CandidateReport } from "@/data/types";
import { buildItems } from "@/lib/buildItems";
import { eventsFor } from "@/lib/ics";
import { historyStart } from "@/data/history";
import { opened } from "@/data/opened";
import { firstSeason, firstSeen, seasonBefore, seasonOf, summerYear } from "@/lib/seasons";
import AddToCalendar from "@/components/AddToCalendar";
import CountryLink from "@/components/CountryLink";
import FollowButton from "@/components/FollowButton";
import FollowEmail from "@/components/FollowEmail";
import EmailSignup from "@/components/EmailSignup";
import Icon from "@/components/Icon";
import ShareButton from "@/components/ShareButton";
import JsonLd from "@/components/JsonLd";
import { cityPages, citiesOf } from "@/lib/landing";
import { breadcrumbs } from "@/lib/schema";
import { faqSchema } from "@/lib/answers";
import { companyFaq } from "@/lib/companyFaq";
import { toolLinks } from "@/lib/testPages";
import { testsOf } from "@/lib/tests";

type Params = { slug: string };

/** "First role this season" and, from the second season on, "Last season": the first day one of its roles went up. */
function seasonFacts(c: Parameters<typeof firstSeen>[0]): [string, string][] {
  const seen = firstSeen(c);
  const now = seasonOf(today());
  const out: [string, string][] = [];
  const day = (f: { day: string; from: string }) => (f.from === "board" ? `First posting went up on ${longDate(f.day)}` : `First role seen open on ${longDate(f.day)}`);
  const last = seen.get(seasonBefore(now));
  if (last && seasonBefore(now) >= firstSeason) out.push(["Last season", day(last)]);
  const here = seen.get(now);
  if (here) out.push(["This season", day(here)]);
  return out;
}

const weeksText = (w: string) => (w === "under 1" ? "under a week" : w === "more than 8" ? "more than 8 weeks" : `${w} weeks`);

/** One line over all reports, once there are at least two: how long people waited and how it ended. */
function reportSummary(reports: CandidateReport[]): string | null {
  if (reports.length < 2) return null;
  const parts: string[] = [];
  const weeks = reports.map((r) => r.weeks).filter((w): w is NonNullable<typeof w> => !!w && w !== "still waiting");
  if (weeks.length >= 2) {
    const count = new Map<string, number>();
    for (const w of weeks) count.set(w, (count.get(w) ?? 0) + 1);
    const [top, n] = [...count].sort((a, b) => b[1] - a[1])[0];
    parts.push(`${n} of ${weeks.length} heard back in ${weeksText(top)}`);
  }
  const outcomes = new Map<string, number>();
  for (const r of reports) outcomes.set(r.outcome, (outcomes.get(r.outcome) ?? 0) + 1);
  parts.push([...outcomes].map(([o, n]) => `${o.toLowerCase()} ${n}`).join(", "));
  return `From ${reports.length} reports: ${parts.join(". Outcomes: ")}.`;
}

export function generateStaticParams(): Params[] {
  return companies.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const c = companies.find((x) => x.slug === slug);
  if (!c) return {};
  // "Optiver internships" is what people type; the process is why they stay
  const kinds = new Set(c.roles.map((r) => r.kind));
  const what = kinds.has("Internship") ? (kinds.size > 1 ? "internships and graduate roles" : "internships") : "graduate roles";
  const title = `${c.name} ${what} ${summerYear(today())}: hiring process and re-apply rule`;
  const d = `${c.name}'s ${what}: the hiring steps, the pay it states and its rule on applying again after a rejection, from the company's own careers page, with the date checked.`;
  return { title, description: d, alternates: { canonical: `/companies/${c.slug}/` }, ...og(`How ${c.name} hires`, d, c.slug, `/companies/${c.slug}/`) };
}

export default async function CompanyPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const c = companies.find((x) => x.slug === slug);
  if (!c) notFound();
  // the newest check of any of its pages: the sources, and the roles that came straight from the job board
  const checked = [...c.sources.map((s) => s.checked), ...c.roles.map((r) => r.checked)].filter(Boolean).sort().at(-1) ?? "";
  const share = shareUrl(c.slug);
  const cities = cityPages().filter((p) => citiesOf(c.city).some((x) => x.slug === p.slug));
  const follow = calendarLinks(`/calendar/companies/${c.slug}.ics`, `internradar, ${c.name}`);
  const summary = reportSummary(c.reports);
  const now = today();
  const states = c.roles.map((r) => ({ r, l: live(r, now) }));
  const open = states.filter((s) => s.l.status === "open" || s.l.status === "rolling");
  const soonRoles = states.filter((s) => s.l.status === "soon");
  const mine = buildItems(now).filter((x) => x.slug === c.slug);
  const itemOf = (title: string, source: string) => mine.find((x) => x.title === title && x.source === source);
  const nextDeadline = open.map((s) => s.r.closes).filter((d): d is string => !!d && d >= now).sort()[0];
  const daysTo = (d: string) => Math.round((Date.parse(d) - Date.parse(now)) / 86_400_000);
  const hasRule = !/^not stated/i.test(c.reapply);
  const payMentioned = c.pay.some((p) => /\d/.test(p) && /€|£|CHF|EUR|GBP|DKK|SEK|NOK|PLN|salary|pay|allowance|remuneration/i.test(p));
  // the questions people type about this company, answered from the same data as the page
  const faq = companyFaq(c, mine, now);
  const tools = toolLinks(testsOf([...c.process, ...c.roles.map((r) => r.process ?? "")]));

  return (
    <>
      <JsonLd
        data={breadcrumbs([
          { name: "internradar", path: "/" },
          { name: "Companies", path: "/companies/" },
          { name: c.name, path: `/companies/${c.slug}/` },
        ])}
      />
      {faq.length >= 2 && <JsonLd data={faqSchema(faq)} />}
      <Section className="pt-7 pb-16 sm:pt-9">
        <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_1px_340px] xl:gap-9">
          <div className="min-w-0 space-y-9">
            <div>
              <p className="mono flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] font-medium tracking-[0.04em] uppercase text-dim">
                <Link href="/companies/" className="text-link hover:underline">
                  Companies
                </Link>
                <span>/</span>
                <CountryLink code={c.country} name={countryName(c.country)} />
                <span>/</span>
                <span className={stale(checked) ? "font-semibold text-soon" : ""}>
                  Checked {longDate(checked)}
                  {stale(checked) ? " (over 3 months ago)" : ""}
                </span>
              </p>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
                <h1 className="font-display text-[32px] leading-tight font-bold text-ink sm:text-[42px]">{c.name}</h1>
                <div className="flex flex-wrap items-center gap-2.5">
                  <FollowButton slug={c.slug} name={c.name} />
                  <ShareButton
                    title={`${c.name} — hiring process & open roles`}
                    text={`${c.name} (${c.city}): ${open.length} open tech roles, hiring steps and re-apply policy on internradar.`}
                    path={`/companies/${c.slug}/`}
                  />
                  <a
                    href={c.careersUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mono inline-flex h-11 items-center gap-1.5 rounded-[2px] bg-ink px-4 text-[12px] font-semibold tracking-[0.06em] uppercase text-bg transition-opacity hover:opacity-90"
                  >
                    Careers page
                    <Icon name="ext" className="h-3.5 w-3.5" />
                    <NewTab />
                  </a>
                </div>
              </div>

              <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-3 border-y border-line py-3.5 sm:grid-cols-5">
                <div>
                  <dt className="mono text-[12px] font-medium tracking-[0.04em] uppercase text-dim">Office</dt>
                  <dd className="mt-0.5 font-sans text-[14px] font-semibold text-ink">{c.city}</dd>
                </div>
                <div>
                  <dt className="mono text-[12px] font-medium tracking-[0.04em] uppercase text-dim">Open roles</dt>
                  <dd className="mt-0.5 font-sans text-[14px] font-semibold text-accent">
                    {open.length} of {c.roles.length} open
                  </dd>
                </div>
                <div>
                  <dt className="mono text-[12px] font-medium tracking-[0.04em] uppercase text-dim">Next deadline</dt>
                  <dd className="mt-0.5 font-sans text-[14px] font-semibold text-ink">
                    {nextDeadline
                      ? `${fuzzyDate(nextDeadline)}${
                          daysTo(nextDeadline) <= 0
                            ? " · today"
                            : daysTo(nextDeadline) === 1
                              ? " · tomorrow"
                              : daysTo(nextDeadline) <= 14
                                ? ` · ${daysTo(nextDeadline)}d`
                                : ""
                        }`
                      : "None listed"}
                  </dd>
                </div>
                <div>
                  <dt className="mono text-[12px] font-medium tracking-[0.04em] uppercase text-dim">Pay mentioned</dt>
                  <dd className="mt-0.5 font-sans text-[14px] font-semibold text-ink">
                    {payMentioned ? (
                      <a href="#pay-heading" className="link">
                        Yes, see below
                      </a>
                    ) : (
                      "No"
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="mono text-[12px] font-medium tracking-[0.04em] uppercase text-dim">Re-apply</dt>
                  <dd className={`mt-0.5 font-sans text-[14px] font-semibold ${hasRule ? "text-soon" : "text-muted"}`}>
                    {hasRule ? (
                      <a href="#reapply-policy" className="underline underline-offset-2">
                        Strict rule
                      </a>
                    ) : (
                      "Not stated"
                    )}
                  </dd>
                </div>
              </dl>

              {(soonRoles.length > 0 || seasonFacts(c).length > 0) && (
                <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 font-sans text-[13.5px] text-muted">
                  {soonRoles.length > 0 && (
                    <span>
                      <b className="font-semibold text-soon">Opening soon:</b> {soonRoles.length} {soonRoles.length === 1 ? "role" : "roles"}
                    </span>
                  )}
                  {seasonFacts(c).map(([k, v]) => (
                    <span key={k}>
                      <b className="font-semibold text-ink">{k}:</b> {v}
                    </span>
                  ))}
                </p>
              )}
            </div>

            <section aria-labelledby="roles-heading">
              <div className="flex items-baseline justify-between border-b-2 border-ink pb-2.5">
                <h2 id="roles-heading" className="font-display text-[22px] font-bold text-ink">
                  Roles at {c.name}
                </h2>
                <span className="mono text-[12px] tracking-[0.04em] uppercase text-dim">
                  {String(c.roles.length).padStart(2, "0")} {c.roles.length === 1 ? "position" : "positions"}
                </span>
              </div>
              <ul className="divide-y divide-line">
                {c.roles.map((r) => {
                  const x = itemOf(r.title, r.source);
                  const st = live(r, now);
                  return (
                    <li key={r.title + r.source} className="py-4">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0 flex-1">
                          {x ? (
                            <Link href={roleHref(x.key)} className="font-serif text-[17px] font-semibold leading-snug text-ink hover:underline">
                              {r.title}
                            </Link>
                          ) : (
                            <span className="font-serif text-[17px] font-semibold leading-snug text-ink">{r.title}</span>
                          )}
                          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                            <StatusLabel status={st.status} text={st.long} />
                            {r.city && <span className="font-sans text-[13px] text-muted">{r.city}</span>}
                            <span className="mono text-[12px] text-dim">
                              Start: {r.start || "On the posting"}
                              {r.duration ? ` · ${r.duration}` : ""}
                            </span>
                          </div>
                          <p className="mt-1.5 font-sans text-[13.5px] leading-[1.45] text-muted">
                            <span className="font-medium text-ink">Who can apply:</span> {r.eligibility || "On the posting"}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-0 font-sans text-[13px] text-dim">
                            {opened[r.source] && <span className="py-1">Posted {longDate(opened[r.source])}</span>}
                            {x && x.added > historyStart && <span className="py-1">Listed since {longDate(x.added)}</span>}
                            {x && <AddToCalendar events={eventsFor([x])} file={`/cal/${x.key}.ics`} className="inline-flex min-h-11 items-center" />}
                            <a
                              href={reportUrl({ company: c.name, title: r.title, source: r.source })}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex min-h-11 items-center underline underline-offset-2 hover:text-ink"
                            >
                              Report error
                              <span className="sr-only"> in {r.title}</span>
                              <NewTab />
                            </a>
                          </div>
                        </div>
                        <div className="shrink-0">
                          <a
                            href={r.source}
                            target="_blank"
                            rel="noreferrer"
                            className="mono inline-flex h-11 items-center gap-1.5 rounded-[2px] border border-ink bg-surface px-3.5 text-[12px] font-semibold tracking-[0.06em] uppercase text-ink transition-colors hover:bg-ink hover:text-bg"
                          >
                            Posting
                            <Icon name="ext" className="h-3.5 w-3.5" />
                            <NewTab />
                          </a>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>

            <section aria-labelledby="hiring-heading">
              <div className="flex items-baseline justify-between gap-3 border-b-2 border-ink pb-2.5">
                <h2 id="hiring-heading" className="font-display text-[22px] font-bold text-ink">
                  How {c.name} hires
                </h2>
                <span className="mono text-[12px] tracking-[0.04em] uppercase text-dim">
                  From company pages
                </span>
              </div>
              <ol className="divide-y divide-line">
                {c.process.map((p, i) => (
                  <li key={i} className="flex items-start gap-5 py-4">
                    <span className="mono w-8 shrink-0 pt-0.5 text-[14px] font-semibold text-accent">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <p className="font-serif text-[15px] leading-[1.55] text-ink">{p}</p>
                  </li>
                ))}
              </ol>
            </section>

            {faq.length >= 2 && (
              <section aria-labelledby="faq-heading">
                <div className="flex items-baseline justify-between gap-3 border-b-2 border-ink pb-2.5">
                  <h2 id="faq-heading" className="font-display text-[22px] font-bold text-ink">
                    Questions about {c.name}
                  </h2>
                  <span className="mono text-[12px] tracking-[0.04em] uppercase text-dim">From the data above</span>
                </div>
                <dl className="divide-y divide-line">
                  {faq.map((p) => (
                    <div key={p.id} id={`q-${p.id}`} className="py-3.5">
                      <dt className="font-sans text-[15px] font-semibold text-ink">{p.q}</dt>
                      <dd className="mt-1 font-serif text-[15px] leading-[1.55] text-muted">
                        {p.a}
                        {/* outside the answer, so the FAQ schema keeps the same text */}
                        {p.id === "test" && tools.length > 0 && (
                          <span className="mt-1 block font-sans text-[14px]">
                            Other companies that name it:{" "}
                            {tools.map((t, i) => (
                              <span key={t.path}>
                                {i > 0 && " · "}
                                <Link href={t.path} className="link">
                                  {t.name}
                                </Link>
                              </span>
                            ))}
                          </span>
                        )}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}

            <section aria-labelledby="pay-heading" className="scroll-mt-16">
              <div className="border-b-2 border-ink pb-2.5">
                <h2 id="pay-heading" className="font-display text-[22px] font-bold text-ink">
                  Pay, visas &amp; relocation
                </h2>
              </div>
              <ul className="divide-y divide-line">
                {c.pay.map((p, i) => (
                  <li key={i} className="py-3 font-serif text-[15px] leading-[1.55] text-muted">
                    {p}
                  </li>
                ))}
              </ul>
            </section>

            {c.notes && c.notes.length > 0 && (
              <section aria-labelledby="notes-heading">
                <div className="border-b border-ink pb-2">
                  <h2 id="notes-heading" className="mono text-[12px] font-semibold tracking-[0.06em] uppercase text-ink">
                    Additional notes
                  </h2>
                </div>
                <ul className="mt-2.5 list-disc space-y-2 pl-5 font-serif text-[15px] leading-[1.55] text-muted">
                  {c.notes.map((n, i) => (
                    <li key={i}>{n}</li>
                  ))}
                </ul>
              </section>
            )}

            <section aria-labelledby="sources-heading">
              <div className="border-b border-ink pb-2">
                <h2 id="sources-heading" className="mono text-[12px] font-semibold tracking-[0.06em] uppercase text-ink">
                  Sources
                </h2>
              </div>
              <ul className="mt-2.5 space-y-1.5 font-sans text-[14px]">
                {c.sources.map((s) => (
                  <li key={s.url}>
                    <a href={s.url} target="_blank" rel="noreferrer" className="link break-all">
                      {stripProtocol(s.url)}
                      <NewTab />
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <div className="hidden xl:block self-stretch bg-line" aria-hidden="true" />

          <aside className="mt-10 space-y-6 xl:mt-0">
            <section
              id="reapply-policy"
              className={`scroll-mt-16 rounded-[2px] border bg-surface p-5 ${
                hasRule ? "border-soon border-t-[3px]" : "border-line"
              }`}
            >
              <p className={`mono text-[12px] font-semibold tracking-[0.06em] uppercase ${hasRule ? "text-soon" : "text-dim"}`}>
                {hasRule ? "Re-apply rule · Strict" : "Re-apply rule"}
              </p>
              <p className="mt-2 font-serif text-[15px] leading-[1.5] text-ink">
                {hasRule ? c.reapply : `${c.name} doesn't state a re-apply wait period on its careers pages.`}
              </p>
              <Link href="/reapply/" className="mono mt-3 inline-flex min-h-11 items-center text-[12px] font-semibold tracking-[0.04em] uppercase text-link hover:underline">
                All re-apply rules →
              </Link>
            </section>

            <section className="border-t-2 border-ink pt-3.5">
              <h2 className="mono text-[12px] font-semibold tracking-[0.06em] uppercase text-ink">
                Role alerts · {c.name}
              </h2>
              <p className="mt-2 font-serif text-[14.5px] leading-[1.45] text-muted">
                Get notified on mornings {c.name} opens a new role, or subscribe to its calendar and RSS feed.
              </p>
              {links.shareEndpoint && links.turnstileSiteKey && (
                <div className="mt-3">
                  <FollowEmail slug={c.slug} name={c.name} endpoint={links.shareEndpoint} siteKey={links.turnstileSiteKey} />
                </div>
              )}
              <p className="mt-2 flex flex-wrap gap-x-4 gap-y-0 font-sans text-[13.5px] text-muted">
                <a href={`/feeds/companies/${c.slug}.xml`} className="link inline-flex min-h-11 items-center" data-track="follow-rss">
                  RSS feed
                </a>
                <a href={follow.google} className="link inline-flex min-h-11 items-center" data-track="follow-google">
                  Google Cal
                </a>
                <a href={follow.apple} className="link inline-flex min-h-11 items-center" data-track="follow-apple">
                  Apple Cal
                </a>
                <a href={follow.outlook} className="link inline-flex min-h-11 items-center" data-track="follow-outlook">
                  Outlook
                </a>
                <Link href="/alerts/" className="link inline-flex min-h-11 items-center">
                  More alerts
                </Link>
              </p>
            </section>

            <section className="border-t-2 border-ink pt-3.5">
              <h2 className="mono text-[12px] font-semibold tracking-[0.06em] uppercase text-ink">
                Candidate reports · {String(c.reports.length).padStart(2, "0")}
              </h2>
              {summary && <p className="mt-2 font-sans text-[14px] font-semibold leading-[1.5] text-ink">{summary}</p>}
              {c.reports.length === 0 ? (
                <p className="mt-2 font-serif text-[14.5px] leading-[1.48] text-muted">
                  Applied at {c.name}? Share which online test you got and how many weeks it took. Anonymous, 60 seconds.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-line">
                  {c.reports.map((rep, i) => (
                    <li key={i} className="py-3 text-[14px] leading-[1.5]">
                      <p className="font-sans font-semibold text-ink">
                        {rep.role}, applied {rep.applied}
                      </p>
                      <p className="mono mt-1 text-[12px] text-accent">{rep.timeline.join(" → ")}</p>
                      {rep.test && <p className="mt-1 font-sans text-muted">Online test: {rep.test}</p>}
                      <p className="mt-1 font-sans text-muted">
                        Outcome: {rep.outcome}
                        {rep.weeks && rep.weeks !== "still waiting" ? `, after ${weeksText(rep.weeks)}` : ""}
                      </p>
                      {rep.notes && <p className="mt-1 font-serif text-muted">{rep.notes}</p>}
                    </li>
                  ))}
                </ul>
              )}
              <Link
                href={share}
                className="mono mt-3.5 flex h-11 w-full items-center justify-center rounded-[2px] border-[1.5px] border-accent text-[12px] font-semibold tracking-[0.06em] uppercase text-accent transition-colors hover:bg-accent hover:text-bg"
                data-track="share-from-company"
              >
                Share your 1-min timeline →
              </Link>
            </section>

            {links.newsletter && (
              <Card className="rounded-[2px] p-4">
                <h2 className="mono text-[12px] font-semibold tracking-[0.06em] uppercase text-accent">
                  The Monday email
                </h2>
                <p className="mt-1.5 font-serif text-[14.5px] leading-[1.45] text-muted">
                  One email on Monday with what closes, what is new and what opens soon{links.mailEditions ? ", for the country you pick" : ""}.
                </p>
                <EmailSignup id="company-email" track="company-email" edition={countries.find((k) => k.code === c.country)?.name} className="mt-3" />
              </Card>
            )}

            {cities.length > 0 && (
              <section className="border-t border-line pt-3.5">
                <h2 className="mono text-[12px] font-semibold tracking-[0.06em] uppercase text-dim">More roles nearby</h2>
                <ul className="mt-2 space-y-1.5 font-sans text-[14px]">
                  {cities.map((p) => (
                    <li key={p.slug}>
                      <Link href={`/cities/${p.slug}/`} className="link">
                        All {p.items.length} roles in {p.city}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </aside>
        </div>
      </Section>
    </>
  );
}

function countryName(code: string): string {
  return countries.find((k) => k.code === code)?.name ?? code;
}
