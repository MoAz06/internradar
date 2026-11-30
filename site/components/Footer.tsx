import Link from "@/components/Link";
import FeedbackLink from "@/components/FeedbackLink";
import { links } from "@/data/companies";
import { fieldPages, fieldTitle, footerCities } from "@/lib/landing";

// the footer is on every page, so these are only worked out once
const fields = fieldPages();
const cities = footerCities();

export default function Footer() {
  const item = "link inline-flex items-center max-md:min-h-11";
  // each group is a row that starts with its name, and from lg a column with its name on top
  const group = "flex flex-wrap content-start gap-x-4 gap-y-0.5";
  const name = "inline-flex items-center font-semibold text-muted max-md:min-h-11 lg:basis-full";
  return (
    <footer className="border-t-2 border-ink bg-bg print:hidden">
      <nav
        aria-label="Fields, cities and languages"
        className="mx-auto grid max-w-[1360px] gap-x-10 gap-y-0.5 px-4 pt-6 text-[13px] sm:px-6 lg:grid-cols-3 lg:px-10"
      >
        <p className={group}>
          <span className={name}>By field</span>
          {fields.map((p) => (
            <Link key={p.slug} href={`/fields/${p.slug}/`} className={item}>
              {fieldTitle[p.field]}
            </Link>
          ))}
        </p>
        <p className={group}>
          <span className={name}>By city</span>
          {cities.map((p) => (
            <Link key={p.slug} href={`/cities/${p.slug}/`} className={item}>
              {p.city}
            </Link>
          ))}
        </p>
        <p className={group}>
          <span className={name}>Other languages</span>
          <Link href="/stages/" lang="nl" className={item}>
            Stages in Nederland
          </Link>
          <Link href="/praktika/" lang="de" className={item}>
            Praktika in Deutschland
          </Link>
          <Link href="/stages-france/" lang="fr" className={item}>
            Stages en France
          </Link>
        </p>
      </nav>
      <div className="mx-auto flex max-w-[1360px] flex-col gap-3 px-4 py-6 text-[13px] text-dim sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-10">
        <span className="font-sans">
          Made by{" "}
          <a href={links.linkedin} className={item}>
            Mohamed Azahrioui
          </a>
          , a CS student in Leiden. Open data, MIT licence.
        </span>
        <span className="flex flex-wrap gap-x-4 gap-y-0.5 font-sans">
          <Link href="/profile/" className={item}>
            Profile
          </Link>
          <Link href="/opening-dates/" className={item}>
            Opening dates
          </Link>
          <Link href="/reapply/" className={item}>
            Re-apply rules
          </Link>
          <Link href="/pay/" className={item}>
            Pay
          </Link>
          <Link href="/answers/" className={item}>
            Questions, answered
          </Link>
          <Link href="/tests/" className={item}>
            Online tests
          </Link>
          <Link href="/changes/" className={item}>
            What changed
          </Link>
          <Link href="/countries/" className={item}>
            By country
          </Link>
          <Link href="/for/" className={item}>
            Near your university
          </Link>
          <Link href="/poster/" className={item}>
            Poster
          </Link>
          <Link href="/stats/" className={item}>
            The season in numbers
          </Link>
          <FeedbackLink className={item} />
          <Link href="/privacy/" className={item}>
            Privacy
          </Link>
          <a href={links.repo} className={item}>
            GitHub
          </a>
        </span>
      </div>
    </footer>
  );
}
