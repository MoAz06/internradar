import type { Metadata } from "next";
import Link from "@/components/Link";
import EmailSignup from "@/components/EmailSignup";
import Section from "@/components/Section";
import { companies, countries, links } from "@/data/companies";
import { buildItems } from "@/lib/buildItems";
import { calendarLinks } from "@/lib/calendarLinks";
import { alternates, og } from "@/lib/og";

const blurb = "Hear about new tech internships in Europe without checking the site: by RSS, in your calendar, or by email.";

export const metadata: Metadata = {
  title: "Alerts",
  description: blurb,
  ...og("Alerts for new internships", blurb, "alerts", "/alerts/"),
  alternates: alternates("/alerts/", { types: { "application/rss+xml": "/feeds/new.xml" } }),
};

export default function AlertsPage() {
  const items = buildItems();
  const cal = calendarLinks("/deadlines.ics", "internradar deadlines");
  const perCountry = countries
    .map((k) => ({ ...k, n: items.filter((x) => x.country === k.code && x.status !== "closed").length }))
    .filter((k) => k.n > 0);

  return (
    <Section className="pt-8 pb-16 sm:pt-10">
      <div className="max-w-[720px]">
        <h1 className="text-[28px] leading-tight font-bold sm:text-[36px]">Alerts</h1>
        <p className="mt-3 text-[17px] leading-[1.6] text-muted">
          {links.newsletter ? "Four" : "Three"} ways to hear about new roles without checking the site. Pick the one you already use.
        </p>

        {links.newsletter && (
          <>
            <h2 className="mt-8 border-t-2 border-ink pt-3 text-[20px] font-bold">By email</h2>
            <p className="mt-1 text-[16px] leading-[1.55] text-muted">
              One email on Monday{links.mailEditions ? " for the country you pick" : ""}: what is new, what closes that week and what opens soon. Nothing else, and you can leave with one click. Your address is kept by Buttondown, see{" "}
              <Link href="/privacy/" className="link">
                privacy
              </Link>
              .
            </p>
            <EmailSignup id="alert-email" track="alerts-email" className="mt-3" note={false} />
          </>
        )}

        <h2 className="mt-8 border-t-2 border-ink pt-3 text-[20px] font-bold">In your calendar</h2>
        <p className="mt-1 text-[16px] leading-[1.55] text-muted">
          Every deadline and opening day, kept up to date by itself.
        </p>
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[16px]">
          <a href={cal.google} className="link" data-track="subscribe-google">
            Google Calendar
          </a>
          <a href={cal.apple} className="link" data-track="subscribe-apple">
            Apple Calendar
          </a>
          <a href={cal.outlook} className="link" data-track="subscribe-outlook">
            Outlook
          </a>
        </p>
        <p className="mt-2 text-[15px] text-muted">
          One country or one company only?{" "}
          <Link href="/calendar/" className="link">
            Calendars per country
          </Link>
          , and every company page has its own.
        </p>

        <h2 className="mt-8 border-t-2 border-ink pt-3 text-[20px] font-bold">RSS</h2>
        <p className="mt-1 text-[16px] leading-[1.55] text-muted">
          A post for every role that&apos;s added to the list, and for every role that opens. Paste a link into a
          reader like Feedly, Inoreader or NetNewsWire.
        </p>
        <ul className="mt-2">
          <li className="border-t border-line py-2.5 text-[16px]">
            <a href="/feeds/new.xml" className="link font-semibold" data-track="feed-all">
              All new roles
            </a>
            <span className="text-[14px] text-muted">, every country</span>
          </li>
          <li className="border-t border-line py-2.5 text-[16px]">
            <a href="/feed.xml" className="link font-semibold" data-track="feed-edition">
              The weekly edition
            </a>
            <span className="text-[14px] text-muted">, one post each Monday with what is new and what closes this week and next</span>
          </li>
        </ul>
        <h3 className="mt-5 text-[15px] font-bold">Per country</h3>
        <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1.5 text-[15px]">
          {perCountry.map((k) => (
            <a key={k.code} href={`/feeds/${k.slug}.xml`} className="link" data-track={`feed-${k.slug}`}>
              {k.name}
            </a>
          ))}
        </p>
        <p className="mt-4 text-[15px] text-muted">
          Per company: every one of the {companies.length}{" "}
          <Link href="/companies/" className="link">
            company pages
          </Link>{" "}
          has a feed and a calendar under Follow.
        </p>

        <h2 className="mt-8 border-t-2 border-ink pt-3 text-[20px] font-bold">In your study Discord</h2>
        <p className="mt-1 text-[16px] leading-[1.55] text-muted">
          Most study associations have a Discord with a channel for internships. A free bot can post every new role there,
          so nobody has to check the site. It takes a minute, and anyone who may add a bot to the server can do it.
        </p>
        <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-[16px] leading-[1.55]">
          <li>
            Add{" "}
            <a href="https://monitorss.xyz/" className="link" data-track="discord-monitorss">
              MonitoRSS
            </a>{" "}
            to the server. It only needs to post in one channel.
          </li>
          <li>
            In its control panel, add a feed: the link of your country above, or{" "}
            {/* on a phone the link is wider than the page, so it may break after the domain */}
            <code className="text-[15px]">
              https://internradar.eu/
              <wbr className="sm:hidden" />
              feeds/new.xml
            </code>{" "}
            for every country.
          </li>
          <li>Pick the channel. From then on each new role shows up there, with the deadline and the link to the posting.</li>
        </ol>
      </div>
    </Section>
  );
}
