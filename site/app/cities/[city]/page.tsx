import type { Metadata } from "next";
import Link from "@/components/Link";
import { notFound } from "next/navigation";
import Section from "@/components/Section";
import RoleFinder from "@/components/RoleFinder";
import JsonLd from "@/components/JsonLd";
import MondayBox, { MondayLink } from "@/components/MondayBox";
import { countries } from "@/data/companies";
import { buildItems } from "@/lib/buildItems";
import { countryPageHref, roleHref } from "@/lib/items";
import { cityPages, citiesOf, type CityPage } from "@/lib/landing";
import { today } from "@/lib/live";
import { og } from "@/lib/og";
import { startView } from "@/lib/rows";
import { breadcrumbs, itemList } from "@/lib/schema";
import { summerYear } from "@/lib/seasons";
import { given, order } from "@/lib/titles";

export const dynamicParams = false;

export function generateStaticParams() {
  return cityPages().map((p) => ({ city: p.slug }));
}

const describe = (p: CityPage, year: number) =>
  `${p.items.length} tech internships and graduate roles in ${p.city} for summer ${year}, open or open soon, at ${p.companies} ${p.companies === 1 ? "company" : "companies"}, ${given(p.items)}.`;

export async function generateMetadata({ params }: { params: Promise<{ city: string }> }): Promise<Metadata> {
  const { city } = await params;
  const p = cityPages().find((x) => x.slug === city);
  if (!p) return {};
  const year = summerYear(today());
  const title = `Tech internships in ${p.city} ${year}`;
  const d = describe(p, year);
  return { title, description: d, ...og(title, d, "companies", `/cities/${p.slug}/`) };
}

export default async function CityPage({ params }: { params: Promise<{ city: string }> }) {
  const { city } = await params;
  const p = cityPages().find((x) => x.slug === city);
  if (!p) notFound();
  const now = today();
  const every = buildItems(now);
  // the closed ones too, so "All, also closed" in the filters works here as on the front page
  const items = every.filter((x) => citiesOf(x.city).some((c) => c.slug === p.slug));
  // there is no country menu here; the names are for the profile in the filters
  const options = countries
    .map((k) => ({ code: k.code, name: k.name, slug: k.slug, count: every.filter((x) => x.country === k.code).length }))
    .filter((k) => k.count > 0);
  const others = cityPages().filter((x) => x.slug !== p.slug);
  const country = countries.find((k) => k.name === p.countryName);
  return (
    <Section className="pt-8 pb-16 sm:pt-10">
      <JsonLd
        data={breadcrumbs([
          { name: "internradar", path: "/" },
          ...(country ? [{ name: country.name, path: countryPageHref(country.code, country.name) }] : []),
          { name: p.city, path: `/cities/${p.slug}/` },
        ])}
      />
      <JsonLd data={itemList(`Tech internships and graduate roles in ${p.city}`, p.items.filter((x) => x.status !== "soon").map((x) => roleHref(x.key)))} />
      <p className="text-[14px] font-bold text-accent">{p.countryName}</p>
      <h1 className="mt-1 text-[28px] leading-tight font-bold sm:text-[40px]">Tech internships and graduate roles in {p.city}</h1>
      <p className="mt-3 max-w-[720px] text-[17px] leading-[1.6] text-muted">
        {describe(p, summerYear(now))} {order(p.items)}
      </p>
      <MondayLink className="xl:hidden" />
      {/* the side column only from xl, as on the front page: below that the list needs the room for the roles */}
      <div className="mt-7 xl:grid xl:grid-cols-[minmax(0,1fr)_280px] xl:gap-10">
        <div className="min-w-0">
          <RoleFinder view={startView(items, now)} countries={options} now={now} scope={{ place: p.city, keys: items.map((x) => x.key) }} />
        </div>
        <div className="max-xl:mt-10">
          <MondayBox id="city-email" anchor edition={p.countryName} className="mb-8" />
          <section aria-labelledby="other-cities">
            <h2 id="other-cities" className="border-t-2 border-ink pt-2.5 font-sans text-[13px] font-bold text-accent">
              Other cities
            </h2>
            <p className="mt-1 flex flex-wrap gap-x-4 text-[15px]">
              {others.map((x) => (
                <Link key={x.slug} href={`/cities/${x.slug}/`} className="link inline-flex min-h-11 items-center">
                  {x.city}
                </Link>
              ))}
            </p>
          </section>
        </div>
      </div>
    </Section>
  );
}
