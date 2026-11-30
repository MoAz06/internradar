import Link from "@/components/Link";
import { lastChecked } from "@/data/companies";
import { reapplyRules } from "@/data/reapply";
import { longDate, shortDate } from "@/lib/format";
import { buildItems } from "@/lib/buildItems";
import MobileNav from "@/components/MobileNav";
import NavLinks from "@/components/NavLinks";
import ThemeToggle from "@/components/ThemeToggle";
import Icon from "@/components/Icon";
import { today } from "@/lib/live";
import { summerYear } from "@/lib/seasons";
import { totalCompanies } from "@/lib/totals";
import { universities } from "@/lib/universities";

/** Site header on desktop; compact bar and index drawer on phones. */
export default function Nav() {
  const now = today();
  const all = buildItems(now);
  const roles = all.filter((x) => x.status === "open" || x.status === "rolling").length;
  const radar = all.filter((x) => x.status === "soon").length;
  const items = [
    { href: "/", label: "Roles" },
    { href: "/today/", label: "Today" },
    { href: "/edition/", label: "This week" },
    { href: "/companies/", label: "Companies" },
    { href: "/pay/", label: "Pay" },
    { href: "/reapply/", label: `Re-apply · ${reapplyRules.length}` },
  ];
  return (
    <>
      <MobileNav
        roles={roles}
        radar={radar}
        companiesCount={totalCompanies}
        reapplyCount={reapplyRules.length}
        checked={shortDate(lastChecked)}
      />
      <header className="mx-auto w-full max-w-[1360px] px-4 pt-5 max-md:hidden sm:px-6 lg:px-10 print:hidden">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center pb-3">
          <span className="mono text-[12px] tracking-[0.06em] uppercase text-muted">
            Europe edition · Vol. {summerYear(now)} · {totalCompanies} companies
          </span>
          <Link href="/" className="font-display text-[34px] leading-none font-bold tracking-tight text-ink">
            internradar
          </Link>
          <span className="flex items-center justify-end gap-4">
            <span className="mono text-[12px] tracking-[0.06em] uppercase text-dim max-lg:hidden">
              Updated {longDate(now)}
            </span>
            <ThemeToggle />
          </span>
        </div>
        <div className="double-rule" />
        <nav aria-label="Main" className="flex flex-wrap items-center justify-between gap-4 border-b border-ink py-2.5">
          <ul className="flex flex-wrap items-center gap-x-6 gap-y-1.5">
            <NavLinks items={items} radarCount={radar} uniCount={universities.length} />
          </ul>
          <Link
            href="/share/"
            className="mono inline-flex h-9 items-center gap-1.5 rounded-[2px] border border-ink px-3 text-[12px] font-semibold tracking-[0.06em] uppercase text-ink transition-colors hover:bg-ink hover:text-bg"
            data-track="share-process"
          >
            Share your process
            <Icon name="ext" className="h-3.5 w-3.5" />
          </Link>
        </nav>
      </header>
    </>
  );
}
