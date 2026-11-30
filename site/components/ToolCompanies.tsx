import Link from "@/components/Link";
import type { ToolCompany } from "@/lib/testPages";

/** Each company with its hiring steps that name the tool, the offices they are for, and its rule on applying again. */
export default function ToolCompanies({ rows }: { rows: ToolCompany[] }) {
  return (
    <ul className="mt-1">
      {rows.map((c) => (
        <li key={c.name} className="border-t border-line py-3 first:border-t-0">
          <p className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span className="font-display text-[17px] leading-snug font-bold">{c.name}</span>
            <span className="font-sans text-[13px] text-dim">
              {c.open === 0 ? "nothing open right now" : `${c.open} open ${c.open === 1 ? "role" : "roles"}`}
            </span>
          </p>
          {c.said.map((s) => (
            <div key={s.offices[0].slug} className="mt-1.5">
              {s.lines.map((l) => (
                <p key={l} className="mt-1 font-serif text-[16px] leading-[1.5]">
                  {l}
                </p>
              ))}
              {/* 44 px high on phones; screen readers hear whose office it is */}
              <p className="flex flex-wrap items-center gap-x-4 font-sans text-[14px] sm:mt-0.5">
                {s.offices.map((o) => (
                  <Link key={o.slug} href={`/companies/${o.slug}/`} className="link inline-flex min-h-11 items-center sm:min-h-0">
                    <span className="sr-only">{c.name}, </span>
                    {o.city}
                  </Link>
                ))}
              </p>
            </div>
          ))}
          {c.rule && <p className="mt-1 text-[15px] leading-[1.45] text-muted">Applying again: {c.rule}</p>}
        </li>
      ))}
    </ul>
  );
}
