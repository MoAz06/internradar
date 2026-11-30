"use client";

import Link from "@/components/Link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { readSaved, SAVED_EVENT, SAVED_KEY } from "@/lib/mine";

function insightsOf(uniCount: number) {
  return [
    { href: "/radar/", label: "On the radar", desc: "Roles opening soon" },
    { href: "/opening-dates/", label: "Opening dates", desc: "When companies open each season" },
    { href: "/stats/", label: "Season in numbers", desc: "Posting waves & test tools" },
    { href: "/for/", label: "Near your university", desc: `${uniCount} university pages & embeds` },
    { href: "/changes/", label: "What changed", desc: "Daily openings & closings log" },
    { href: "/answers/", label: "Questions, answered", desc: "Straight answers on visas, tests & timing" },
    { href: "/alerts/", label: "Alerts & calendars", desc: "RSS, email & ICS feeds" },
    { href: "/poster/", label: "Printable poster", desc: "A4 deadline sheet with QR code" },
    { href: "/profile/", label: "My profile", desc: "Level, countries & visa preset" },
    { href: "/about/", label: "About", desc: "How internradar works" },
  ];
}

/** Desktop menu links: current page underlined, Insights dropdown for secondary pages, and My applications with saved count. */
export default function NavLinks({
  items,
  radarCount,
  uniCount,
}: {
  items: { href: string; label: string }[];
  radarCount: number;
  uniCount: number;
}) {
  const path = usePathname();
  const [saved, setSaved] = useState(0);
  const [insightsOpen, setInsightsOpen] = useState(false);
  const menuRef = useRef<HTMLLIElement>(null);
  const insightLinks = insightsOf(uniCount);

  useEffect(() => {
    const read = () => setSaved(readSaved().length);
    read();
    const onStorage = (e: StorageEvent) => e.key === SAVED_KEY && read();
    window.addEventListener(SAVED_EVENT, read);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(SAVED_EVENT, read);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  useEffect(() => setInsightsOpen(false), [path]);

  useEffect(() => {
    if (!insightsOpen) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setInsightsOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setInsightsOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [insightsOpen]);

  const current = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  const onInsights = insightLinks.some((l) => path.startsWith(l.href));
  const onMine = path.startsWith("/mine/");

  return (
    <>
      {items.map((i) => {
        const on = current(i.href);
        return (
          <li key={i.href}>
            <Link
              href={i.href}
              aria-current={on ? "page" : undefined}
              className={`mono inline-block pb-1 text-[12px] tracking-[0.06em] uppercase transition-colors ${
                on ? "border-b-2 border-accent font-semibold text-accent" : "border-b-2 border-transparent font-medium text-ink hover:text-accent"
              }`}
            >
              {i.label}
            </Link>
          </li>
        );
      })}

      <li ref={menuRef} className="relative">
        <button
          type="button"
          onClick={() => setInsightsOpen((v) => !v)}
          aria-expanded={insightsOpen}
          aria-controls="masthead-insights"
          className={`mono inline-flex items-center gap-1 pb-1 text-[12px] tracking-[0.06em] uppercase cursor-pointer transition-colors ${
            onInsights || insightsOpen
              ? "border-b-2 border-accent font-semibold text-accent"
              : "border-b-2 border-transparent font-medium text-ink hover:text-accent"
          }`}
        >
          Insights
          <span aria-hidden="true" className="text-[12px]">
            {insightsOpen ? "▴" : "▾"}
          </span>
        </button>

        {insightsOpen && (
          <div
            id="masthead-insights"
            className="absolute top-full left-0 z-40 mt-2.5 w-[320px] rounded-[2px] border border-ink bg-surface p-2 shadow-xl"
          >
            <ul className="divide-y divide-line">
              {insightLinks.map((l, idx) => {
                const on = path.startsWith(l.href);
                const count = l.href === "/radar/" && radarCount > 0 ? ` · ${radarCount}` : "";
                return (
                  <li key={l.href}>
                    <Link
                      href={l.href}
                      onClick={() => setInsightsOpen(false)}
                      aria-current={on ? "page" : undefined}
                      className={`flex items-baseline justify-between gap-3 px-2.5 py-2 transition-colors ${
                        on ? "bg-raised text-accent" : "hover:bg-raised"
                      }`}
                    >
                      <div className="min-w-0">
                        <span className="block font-sans text-[14px] font-semibold text-ink">
                          {l.label}
                          {count && <span className="mono font-normal text-accent">{count}</span>}
                        </span>
                        <span className="block font-sans text-[12px] text-muted">{l.desc}</span>
                      </div>
                      <span className="mono shrink-0 text-[12px] text-dim">{String(idx + 1).padStart(2, "0")}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </li>

      <li>
        <Link
          href="/mine/"
          aria-current={onMine ? "page" : undefined}
          data-track="to-mine"
          className={`mono inline-block pb-1 text-[12px] tracking-[0.06em] uppercase transition-colors ${
            onMine ? "border-b-2 border-accent font-semibold text-accent" : "border-b-2 border-transparent font-medium text-ink hover:text-accent"
          }`}
        >
          My applications{saved > 0 ? ` · ${saved}` : ""}
          {saved > 0 && <span className="sr-only"> ({saved} saved)</span>}
        </Link>
      </li>
    </>
  );
}
