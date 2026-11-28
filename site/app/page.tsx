import type { Metadata } from "next";
import { shareUrl } from "@/lib/share";
import Link from "next/link";
import Section from "@/components/Section";
import NewTab from "@/components/NewTab";
import EmailSignup from "@/components/EmailSignup";
import RoleFinder from "@/components/RoleFinder";
import JsonLd from "@/components/JsonLd";
import { companies, countries, links, radar } from "@/data/companies";
import { reapplyRules } from "@/data/reapply";
import { longDate } from "@/lib/format";
import { today, upcoming } from "@/lib/live";
import { buildItems } from "@/lib/buildItems";
import { allPlacePages, fieldTitle, inCountry } from "@/lib/landing";
import { startView } from "@/lib/rows";
import { dataset, siteGraph } from "@/lib/schema";

/** What people type into Google is "tech internships" and "tech internships london", so the home page says that
 * in its title. The count comes from the night's build, like the headline. */
export function generateMetadata(): Metadata {
  const items = buildItems(today());
  const open = items.filter((x) => x.status === "open" || x.status === "rolling").length;
  const countries = new Set(items.map((x) => x.country)).size;
  return {
    title: { absolute: "Tech internships in Europe 2027 - internradar" },
    description: `${open} tech internships and graduate roles open in ${countries} European countries, with the deadline, the hiring process and when you can apply again after a rejection.`,
    alternates: { canonical: "/" },
  };
}

/** The re-apply story leads the side column until this day. */
const STORY_UNTIL = "2026-12-15";
const RADAR_HOME = 4;

/** Short versions of the strictest rules, for the front page. The full ones are on /reapply/. */
const strictest: [slug: string, short: string][] = [
  ["optiver", "8 months, any office, even after just the online test"],
  ["helsing-munich", "6 months"],
  ["bending-spoons-milan", "1 year for a similar job"],
  ["da-vinci-trading", "the test only once"],
];

type Week = { fresh: number; closing: number };

/** What the Monday email is, with this week's numbers, so the sign-up says what you'd get. */
function MondayMail({ week, id }: { week: Week; id: string }) {
  return (
    <>
      <p className="mt-2 font-serif text-[14.5px] leading-[1.45] text-muted">
        One email every Monday morning:{" "}
        <b className="font-semibold text-ink">{week.closing}</b> {week.closing === 1 ? "role closes" : "roles close"} that week and{" "}
        <b className="font-semibold text-ink">{week.fresh}</b> {week.fresh === 1 ? "is" : "are"} newly opened.{" "}
        <Link href="/edition/" className="link">
          See this week&apos;s
        </Link>
      </p>
      <EmailSignup id={id} track={id} className="mt-3" note={false} />
      <p className="mt-2 font-sans text-[12px] leading-snug text-dim">
        Sent by Buttondown. Unsubscribe any time.{" "}
        <Link href="/privacy/" className="link">
          Privacy
        </Link>
      </p>
    </>
  );
}

/** Desktop's right editorial column: Re-apply Dossier, The Monday Dispatch, Opening Next, and Colophon. */
function Rail({ story, next, week }: { story: boolean; next: ReturnType<typeof upcoming>; week: Week }) {
  const shell = reapplyRules.find((r) => r.slug === "shell")!;
  const head = (title: string, more?: { href: string; label: string }, accent: "pine" | "vermilion" | "ink" = "ink") => (
    <h2 className="flex items-baseline justify-between border-t-2 border-ink pt-3">
      <span
        className={`mono text-[10.5px] font-semibold tracking-[0.1em] uppercase ${
          accent === "vermilion" ? "text-soon" : accent === "pine" ? "text-accent" : "text-ink"
        }`}
      >
        {title}
      </span>
      {more && (
        <Link href={more.href} className="mono text-[10.5px] font-medium tracking-[0.06em] uppercase text-link hover:underline">
          {more.label} →
        </Link>
      )}
    </h2>
  );
  return (
    // a labelled section, not an aside: it sits inside main, and an aside there confuses screen reader landmarks
    <section aria-label="More on internradar" className="grid gap-x-8 gap-y-7 max-md:hidden md:mt-10 md:grid-cols-2 xl:mt-0 xl:grid-cols-1 xl:content-start">
      <section>
        {head("Re-apply dossier", { href: "/reapply/", label: `All ${reapplyRules.length}` }, "vermilion")}
        {story ? (
          <>
            <p className="font-display mt-2.5 text-[19px] leading-[1.32] font-bold text-balance text-ink">
              Rejected by Shell? Apply again within 10 months and it&apos;s turned down automatically.
            </p>
            <p className="mt-1.5 font-serif text-[13.5px] leading-[1.45] italic text-muted">
              From the{" "}
              <a href={shell.url} target="_blank" rel="noreferrer" className="link not-italic">
                Shell graduate programme page
                <NewTab />
              </a>
              . Checked {longDate(shell.checked)}.
            </p>
          </>
        ) : (
          <p className="mt-2 font-serif text-[14.5px] leading-[1.45] text-muted">
            When you can apply again after a rejection. The strictest policies:
          </p>
        )}
        <ul className="mt-3">
          {strictest.map(([slug, short]) => {
            const r = reapplyRules.find((x) => x.slug === slug)!;
            return (
              <li key={slug} className="flex items-baseline justify-between gap-3 border-b border-line py-2">
                <Link href={`/companies/${r.slug}/`} className="font-sans text-[13px] font-semibold text-ink hover:underline">
                  {r.company}
                </Link>
                <span className="mono text-right text-[11px] font-medium text-soon">{short}</span>
              </li>
            );
          })}
        </ul>
      </section>

      {links.newsletter && (
        <section className="rounded-[2px] border border-line bg-surface p-4">
          <h2 className="mono text-[10.5px] font-semibold tracking-[0.1em] uppercase text-accent">
            The Monday dispatch
          </h2>
          <MondayMail week={week} id="home-email" />
        </section>
      )}

      <section id="radar">
        {head("Opening next", next.length ? { href: "/radar/", label: `All ${next.length}` } : undefined, "ink")}
        {next.length === 0 ? (
          <p className="mt-2 font-serif text-[14.5px] text-muted">Nothing with a known date right now.</p>
        ) : (
          <ul className="mt-1">
            {next.slice(0, RADAR_HOME).map((r) => (
              <li key={r.sortKey + r.role} className="border-b border-line py-2.5">
                <Link href={`/companies/${r.slug}/`} className="block group">
                  <span className="mono block text-[10.5px] font-semibold tracking-[0.08em] uppercase text-accent">
                    {r.opens}
                  </span>
                  <span className="mt-0.5 block font-serif text-[14.5px] leading-snug text-ink group-hover:underline">
                    <b className="font-semibold">{r.company}</b> — {r.role}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-2.5">
          <Link href="/calendar/" className="mono text-[11px] font-medium tracking-[0.06em] uppercase text-link hover:underline">
            Every date in your calendar →
          </Link>
        </p>
      </section>

      <section>
        {head("From a student in Leiden", undefined, "ink")}
        <p className="mt-2 font-serif text-[14.5px] leading-[1.52] text-muted">
          Deadlines, online test tools, and re-apply cooldowns straight from each company&apos;s own page. I&apos;m a CS student in Leiden and I&apos;m applying too.{" "}
          <Link href="/about/" className="link">
            How the list works
          </Link>
        </p>
      </section>
    </section>
  );
}

export default function Home() {
  const now = today();
  const items = buildItems(now);
  const open = items.filter((x) => x.status === "open" || x.status === "rolling");
  const fresh = items.filter((x) => x.fresh).length;
  const week: Week = { fresh, closing: open.filter((x) => x.urgent).length };
  const story = now <= STORY_UNTIL;
  const next = upcoming(radar, now);
  const options = countries
    .map((k) => ({
      code: k.code,
      name: k.name,
      slug: k.slug,
      count: items.filter((x) => x.country === k.code).length,
      open: open.filter((x) => x.country === k.code).length,
    }))
    .filter((k) => k.count > 0);

  return (
    <>
      <JsonLd data={siteGraph("Tech internships and graduate roles in Europe, with each company's hiring process, its rule on applying again and the pay it states.")} />
      <JsonLd data={dataset({ roles: items.filter((x) => x.status !== "closed").length, companies: companies.length, countries: options.length }, now)} />
      {/* Broadsheet lead: compact 2-line hero on mobile so 2-3 roles sit above the fold; full editorial masthead + 1px column rule on xl */}
      <Section className="pt-6 pb-10 max-md:pt-3 max-md:pb-6">
        <div className="mb-5 max-md:mb-3">
          <h1 className="font-display leading-[1.18] text-ink">
            <span className="text-[38px] leading-none font-bold text-accent max-md:text-[26px]">{open.length}</span>{" "}
            <span className="text-[26px] font-normal max-md:text-[20px]">
              tech internships and graduate roles open in Europe
            </span>
          </h1>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <p className="mono text-[11px] tracking-[0.06em] uppercase text-muted max-md:text-[10px]">
              <b className="font-semibold text-ink">{companies.length}</b> companies ·{" "}
              <b className="font-semibold text-ink">{fresh}</b> new this week ·{" "}
              <Link href="/countries/" className="text-link hover:underline">
                {options.length} countries
              </Link>
              {links.newsletter && (
                <span className="md:hidden">
                  {" "}
                  ·{" "}
                  <a href="#monday-email" className="text-link underline underline-offset-2">
                    Monday email
                  </a>
                </span>
              )}
            </p>
            <Link
              href="/profile/"
              className="mono text-[11px] font-semibold tracking-[0.07em] uppercase text-accent hover:underline max-md:hidden"
            >
              Set your profile →
            </Link>
          </div>
        </div>
        <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_1px_300px] xl:gap-8">
          <div className="min-w-0">
            <RoleFinder view={startView(items, now)} countries={options} now={now} />
          </div>
          <div className="hidden xl:block self-stretch bg-line" aria-hidden="true" />
          <Rail story={story} next={next} week={week} />
        </div>
      </Section>

      <Section className="pb-14">
        {/* phones have no side column: the dispatch, re-apply story and radar follow the list */}
        {links.newsletter && (
          <section id="monday-email" className="mb-6 scroll-mt-16 rounded-[2px] border border-line bg-surface p-4 md:hidden">
            <h2 className="mono text-[10.5px] font-semibold tracking-[0.1em] uppercase text-accent">
              The Monday dispatch
            </h2>
            <MondayMail week={week} id="home-email-phone" />
          </section>
        )}
        <p className="mb-5 border-t-2 border-ink pt-3 text-[15.5px] leading-[1.5] md:hidden">
          {story
            ? "Rejected by Shell? Apply again within 10 months and it's turned down automatically. "
            : "When can you apply again after a rejection? "}
          <Link href="/reapply/" className="link font-semibold">
            All {reapplyRules.length} re-apply rules
          </Link>
        </p>
        {next[0] && (
          <p className="mb-5 border-t-2 border-ink pt-3 text-[15.5px] leading-[1.5] md:hidden">
            Opening next: {next[0].company}, {next[0].opens}.{" "}
            <Link href="/radar/" className="link font-semibold">
              All {next.length} on the radar
            </Link>
          </p>
        )}
        {/* the pages people search for word by word, so they are one click from the front page */}
        <section className="mb-5 border-t-2 border-ink pt-3">
          <h2 className="mono text-[11px] font-semibold tracking-[0.1em] uppercase text-accent">By place and field</h2>
          <p className="mt-1.5 flex flex-wrap gap-x-4 gap-y-0.5 text-[15px]">
            {[...allPlacePages()]
              .sort((a, b) => b.items.length - a.items.length)
              .slice(0, 14)
              .map((p) => (
                <Link key={p.path} href={p.path} className="link inline-flex min-h-10 items-center">
                  {p.what === "Graduate" ? "Graduate jobs" : fieldTitle[p.what]} in {p.kind === "country" ? inCountry(p.placeName) : p.placeName}
                </Link>
              ))}
            <Link href="/countries/" className="link inline-flex min-h-10 items-center font-semibold">
              Every country →
            </Link>
          </p>
        </section>
        <p className="border-t border-line pt-4 text-[15.5px] text-muted">
          Went through one of these processes?{" "}
          <Link href={shareUrl()} className="link font-semibold">
            Share how it went
          </Link>
          , it helps the next person. How the list works is on the{" "}
          <Link href="/about/" className="link">
            about page
          </Link>
          .
        </p>
      </Section>
    </>
  );
}
