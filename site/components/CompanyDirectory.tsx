"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import Icon from "@/components/Icon";

export type DirectoryCountry = {
  code: string;
  slug: string;
  name: string;
  companies: {
    slug: string;
    name: string;
    city: string;
    total: number;
    open: number;
    soon: number;
  }[];
};

/** Interactive editorial company directory: instant search + underline country jump strip. */
export default function CompanyDirectory({ groups }: { groups: DirectoryCountry[] }) {
  const [q, setQ] = useState("");
  const [country, setCountry] = useState("");

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return groups
      .filter((g) => !country || g.code === country)
      .map((g) => ({
        ...g,
        companies: term
          ? g.companies.filter((c) => `${c.name} ${c.city} ${g.name}`.toLowerCase().includes(term))
          : g.companies,
      }))
      .filter((g) => g.companies.length > 0);
  }, [groups, q, country]);

  const totalShown = filtered.reduce((n, g) => n + g.companies.length, 0);

  return (
    <div>
      {/* Architectural Search + Country Underline Strip */}
      <div className="border-y border-ink">
        <div className="flex items-center gap-2.5 bg-surface px-3">
          <label htmlFor="company-search" className="sr-only">
            Search companies or cities
          </label>
          <Icon name="search" className="h-4 w-4 shrink-0 text-dim" />
          <input
            id="company-search"
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search 299 companies or cities…"
            autoComplete="off"
            className="h-11 min-w-0 flex-1 bg-transparent font-sans text-[15px] text-ink placeholder:text-dim focus:outline-none max-md:text-[16px]"
          />
          <span className="mono shrink-0 text-[11px] uppercase tracking-[0.06em] text-dim">
            {totalShown} shown
          </span>
        </div>

        <div
          role="group"
          aria-label="Filter by country"
          className="no-scrollbar flex items-center gap-5 overflow-x-auto border-t border-line bg-bg px-3"
        >
          <button
            type="button"
            aria-pressed={!country}
            onClick={() => setCountry("")}
            className={`mono flex h-10 shrink-0 items-baseline gap-1.5 border-b-2 text-[11px] tracking-[0.06em] whitespace-nowrap uppercase cursor-pointer ${
              !country ? "border-ink font-semibold text-ink" : "border-transparent font-medium text-muted hover:text-ink"
            }`}
          >
            All
            <span className={`text-[10px] font-normal ${!country ? "text-accent" : "text-dim"}`}>
              {groups.reduce((n, g) => n + g.companies.length, 0)}
            </span>
          </button>
          {groups.map((g) => {
            const on = country === g.code;
            return (
              <button
                key={g.code}
                type="button"
                aria-pressed={on}
                onClick={() => setCountry(on ? "" : g.code)}
                className={`mono flex h-10 shrink-0 items-baseline gap-1.5 border-b-2 text-[11px] tracking-[0.06em] whitespace-nowrap uppercase cursor-pointer ${
                  on ? "border-ink font-semibold text-ink" : "border-transparent font-medium text-muted hover:text-ink"
                }`}
              >
                {g.name}
                <span className={`text-[10px] font-normal ${on ? "text-accent" : "text-dim"}`}>{g.companies.length}</span>
              </button>
            );
          })}
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="py-8 font-serif text-[15px] text-muted">No companies match &ldquo;{q}&rdquo;.</p>
      ) : (
        <div className="mt-8 space-y-10">
          {filtered.map((k) => (
            <section key={k.code} id={k.slug} className="scroll-mt-16">
              <div className="flex items-baseline justify-between border-b-2 border-ink pb-2">
                <h2 className="font-display text-[20px] font-bold text-ink">{k.name}</h2>
                <span className="mono text-[10.5px] tracking-[0.08em] uppercase text-dim">
                  {k.companies.length} {k.companies.length === 1 ? "company" : "companies"}
                </span>
              </div>
              <ul className="mt-3 grid grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
                {k.companies.map((c) => (
                  <li key={c.slug} className="border-b border-line pb-2.5">
                    <Link href={`/companies/${c.slug}/`} className="font-serif text-[16px] font-semibold text-ink hover:text-accent hover:underline">
                      {c.name}
                    </Link>
                    <p className="mono mt-0.5 text-[11.5px] text-muted">
                      {c.city} · {c.total} {c.total === 1 ? "role" : "roles"}
                      {c.open > 0 && <span className="font-semibold text-accent"> · {c.open} open</span>}
                      {c.soon > 0 && <span className="font-semibold text-soon"> · {c.soon} soon</span>}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
