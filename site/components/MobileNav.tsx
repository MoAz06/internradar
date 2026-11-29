"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Icon from "@/components/Icon";
import ThemeToggle from "@/components/ThemeToggle";
import { readSaved, SAVED_EVENT, SAVED_KEY } from "@/lib/mine";
import { canInstall, install, onInstallChange } from "@/lib/install";

export const INDEX_EVENT = "internradar:index";

type Entry = { href: string; label: string; meta?: string; track?: string };

/** Mobile editorial masthead + full Index drawer (also reachable from the bottom dock's INDEX tab). */
export default function MobileNav({
  roles,
  radar,
  reapplyCount,
  checked,
}: {
  roles: number;
  radar: number;
  reapplyCount: number;
  checked: string;
}) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(0);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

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

  useEffect(() => {
    const onToggle = () => setOpen((v) => !v);
    window.addEventListener(INDEX_EVENT, onToggle);
    return () => window.removeEventListener(INDEX_EVENT, onToggle);
  }, []);

  const [installable, setInstallable] = useState(false);
  useEffect(() => {
    const read = () => setInstallable(canInstall());
    read();
    return onInstallChange(read);
  }, []);

  useEffect(() => setOpen(false), [path]);

  useEffect(() => {
    if (!open) return;
    const back = button.current;
    document.body.style.overflow = "hidden";
    panel.current?.querySelector<HTMLElement>("a, button")?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
      if (e.key !== "Tab" || !panel.current) return;
      const all = [...panel.current.querySelectorAll<HTMLElement>("a, button")];
      const first = all[0];
      const last = all[all.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", onKey);
      back?.focus({ preventScroll: true });
    };
  }, [open]);

  const sections: { num: string; title: string; entries: Entry[] }[] = [
    {
      num: "01",
      title: "Live Roles",
      entries: [
        { href: "/", label: "All open roles", meta: String(roles) },
        { href: "/today/", label: "Today" },
        { href: "/edition/", label: "This week's edition" },
        { href: "/radar/", label: "On the radar", meta: radar ? `${radar} soon` : undefined },
      ],
    },
    {
      num: "02",
      title: "Research & Data",
      entries: [
        { href: "/companies/", label: "Companies", meta: "Dossiers" },
        { href: "/pay/", label: "Pay comparison", meta: "Stated €" },
        { href: "/reapply/", label: "Re-apply rules", meta: `${reapplyCount} strict` },
        { href: "/opening-dates/", label: "Opening dates" },
        { href: "/stats/", label: "The season in numbers" },
        { href: "/changes/", label: "What changed" },
        { href: "/answers/", label: "Questions, answered" },
      ],
    },
    {
      num: "03",
      title: "Your Radar & Campus",
      entries: [
        { href: "/mine/", label: "My saved roles", meta: saved ? String(saved) : undefined },
        { href: "/profile/", label: "My profile" },
        { href: "/alerts/", label: "Alerts & calendars" },
        { href: "/for/", label: "Near your university" },
        { href: "/poster/", label: "Printable A4 poster" },
      ],
    },
    {
      num: "04",
      title: "Contribute",
      entries: [
        { href: "/share/", label: "Share your process", meta: "60s", track: "share-process" },
        { href: "/about/", label: "About internradar" },
      ],
    },
  ];

  const current = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));

  return (
    <>
      <header className="sticky top-0 z-30 bg-bg md:hidden print:hidden">
        <div className="flex h-12 items-center justify-between px-3">
          <button
            ref={button}
            type="button"
            onClick={() => setOpen(true)}
            aria-expanded={open}
            aria-controls="menu"
            className="mono flex h-11 items-center gap-1.5 pr-2 text-[10.5px] font-semibold tracking-[0.09em] uppercase text-ink cursor-pointer"
          >
            <Icon name="menu" className="h-4 w-4" />
            Index
          </button>
          <Link href="/" className="font-display text-[22px] leading-none font-bold tracking-tight text-ink">
            internradar
          </Link>
          <ThemeToggle compact />
        </div>
        <div className="double-rule mx-3" />
      </header>

      {open && (
        <div className="fixed inset-0 z-50 md:hidden print:hidden">
          <button
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            onClick={() => setOpen(false)}
            className="absolute inset-0 h-full w-full bg-black/50"
          />
          <div
            ref={panel}
            id="menu"
            role="dialog"
            aria-modal="true"
            aria-label="Site index"
            className="absolute inset-y-0 left-0 flex w-[300px] max-w-[86vw] flex-col overflow-y-auto border-r border-ink bg-bg px-4 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-[calc(1.5rem+env(safe-area-inset-bottom))]"
          >
            <div className="flex items-center justify-between border-b border-ink pb-2.5">
              <div>
                <span className="font-display text-[20px] font-bold leading-none text-ink">Index</span>
                <span className="mono ml-2 text-[10px] tracking-[0.08em] uppercase text-dim">Checked {checked}</span>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="mono flex h-10 items-center px-2 text-[10.5px] font-semibold tracking-[0.08em] uppercase text-ink cursor-pointer"
              >
                Close ×
              </button>
            </div>

            <nav aria-label="Main" className="mt-4 space-y-5">
              {sections.map((sec) => (
                <div key={sec.num}>
                  <p className="mono mb-1.5 flex items-center gap-2 text-[10px] font-semibold tracking-[0.1em] uppercase text-dim">
                    <span>{sec.num}</span>
                    <span className="text-muted">{sec.title}</span>
                  </p>
                  <ul className="divide-y divide-line border-t border-line">
                    {sec.entries.map((e) => {
                      const on = current(e.href);
                      return (
                        <li key={e.href}>
                          <Link
                            href={e.href}
                            onClick={() => setOpen(false)}
                            aria-current={on ? "page" : undefined}
                            data-track={e.track}
                            className={`flex min-h-11 items-baseline justify-between gap-2 py-2 text-[15.5px] ${
                              on ? "font-semibold text-accent" : "font-serif text-ink hover:text-accent"
                            }`}
                          >
                            <span>{e.label}</span>
                            {e.meta && <span className="mono shrink-0 text-[10.5px] text-accent">{e.meta}</span>}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </nav>

            {installable && (
              <button
                type="button"
                onClick={() => install()}
                className="mono mt-5 flex h-11 w-full items-center justify-center gap-2 rounded-[2px] border border-ink bg-surface text-[11px] font-semibold tracking-[0.08em] uppercase text-ink"
                data-track="install-app"
              >
                <Icon name="install" className="h-4 w-4" />
                Install app
              </button>
            )}

            <div className="mt-6 flex items-center justify-between border-t border-line pt-4">
              <span className="mono text-[10px] tracking-[0.08em] uppercase text-dim">Appearance</span>
              <ThemeToggle />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
