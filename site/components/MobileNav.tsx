"use client";

import Link from "@/components/Link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Icon from "@/components/Icon";
import ThemeToggle from "@/components/ThemeToggle";
import { readSaved, SAVED_EVENT, SAVED_KEY } from "@/lib/mine";
import { canInstall, install, onInstallChange } from "@/lib/install";

export const INDEX_EVENT = "internradar:index";
export const INDEX_STATE_EVENT = "internradar:index-state";

type Entry = { href: string; label: string; meta?: string; track?: string };

/** Mobile header and slide-out index drawer. */
export default function MobileNav({
  roles,
  radar,
  companiesCount,
  reapplyCount,
  checked,
}: {
  roles: number;
  radar: number;
  companiesCount: number;
  reapplyCount: number;
  checked: string;
}) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(0);
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number; t: number; locked: "h" | "v" | null } | null>(null);
  const dragRef = useRef(0);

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
  const [iosTip, setIosTip] = useState(false);
  useEffect(() => {
    const read = () => setInstallable(canInstall());
    read();
    const ua = navigator.userAgent;
    const isIos = /iPad|iPhone|iPod/.test(ua) || (ua.includes("Mac") && "ontouchend" in document);
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
    setIosTip(isIos && !standalone);
    return onInstallChange(read);
  }, []);

  useEffect(() => setOpen(false), [path]);

  useEffect(() => {
    window.dispatchEvent(new CustomEvent(INDEX_STATE_EVENT, { detail: open }));
    if (!open) return;
    const back = button.current;
    document.body.style.overflow = "hidden";
    const raf = requestAnimationFrame(() => {
      panel.current?.querySelector<HTMLElement>("a, button")?.focus({ preventScroll: true });
    });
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
      cancelAnimationFrame(raf);
      document.body.style.overflow = "";
      document.removeEventListener("keydown", onKey);
      back?.focus({ preventScroll: true });
    };
  }, [open]);

  const onTouchStart = (e: React.TouchEvent) => {
    if (!open || e.touches.length !== 1) return;
    const t = e.touches[0];
    touch.current = { x: t.clientX, y: t.clientY, t: Date.now(), locked: null };
    dragRef.current = 0;
  };

  const onTouchMove = (e: React.TouchEvent) => {
    const s = touch.current;
    if (!s || e.touches.length !== 1) return;
    const t = e.touches[0];
    const dx = t.clientX - s.x;
    const dy = t.clientY - s.y;
    if (s.locked === null && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) {
      s.locked = dx < 0 && Math.abs(dx) > Math.abs(dy) * 1.2 ? "h" : "v";
    }
    if (s.locked === "h") {
      const next = Math.min(0, dx);
      dragRef.current = next;
      setDragging(true);
      setDragX(next);
    }
  };

  const onTouchEnd = () => {
    const s = touch.current;
    touch.current = null;
    if (!s || s.locked !== "h") return;
    const dist = dragRef.current;
    const vx = Math.abs(dist) / Math.max(1, Date.now() - s.t);
    setDragging(false);
    setDragX(0);
    dragRef.current = 0;
    if (dist < -72 || (dist < -24 && vx > 0.35)) setOpen(false);
  };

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
      title: "Companies & rules",
      entries: [
        { href: "/companies/", label: "Companies", meta: String(companiesCount) },
        { href: "/companies/#cities", label: "Cities" },
        { href: "/companies/#fields", label: "Fields" },
        { href: "/pay/", label: "Pay comparison", meta: "Stated €" },
        { href: "/reapply/", label: "Re-apply rules", meta: String(reapplyCount) },
        { href: "/opening-dates/", label: "Opening dates" },
        { href: "/stats/", label: "The season in numbers" },
        { href: "/changes/", label: "What changed" },
        { href: "/answers/", label: "Questions, answered" },
      ],
    },
    {
      num: "03",
      title: "Your applications & campus",
      entries: [
        { href: "/mine/", label: "My applications", meta: saved ? String(saved) : undefined },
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

  const current = (href: string) => {
    if (href.includes("#")) return href === "/companies/#cities" ? path.startsWith("/cities/") : path.startsWith("/fields/");
    return href === "/" ? path === "/" : path.startsWith(href);
  };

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
            className="mono flex h-11 items-center gap-1.5 pr-2 text-[12px] font-semibold tracking-[0.06em] uppercase text-ink cursor-pointer"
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

      <div
        aria-hidden={!open}
        inert={!open}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onTouchCancel={onTouchEnd}
        className={`fixed inset-0 z-50 md:hidden print:hidden ${open ? "pointer-events-auto" : "pointer-events-none"}`}
      >
        <button
          type="button"
          tabIndex={-1}
          aria-hidden="true"
          onClick={() => setOpen(false)}
          style={dragging ? { opacity: Math.max(0, 1 + dragX / 300) } : undefined}
          className={`absolute inset-0 h-full w-full bg-black/50 ${
            dragging ? "" : "transition-opacity duration-200 ease-out"
          } ${open ? "opacity-100" : "opacity-0"}`}
        />
        <div
          ref={panel}
          id="menu"
          role="dialog"
          aria-modal="true"
          aria-label="Site index"
          style={dragging ? { transform: `translateX(${dragX}px)` } : undefined}
          className={`absolute inset-y-0 left-0 flex w-[300px] max-w-[86vw] flex-col overflow-y-auto overscroll-contain border-r border-ink bg-bg px-4 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-[calc(1.5rem+env(safe-area-inset-bottom))] will-change-transform ${
            dragging ? "" : "transition-transform duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
          } ${open ? "translate-x-0" : "-translate-x-full"}`}
        >
          <div className="flex items-center justify-between border-b border-ink pb-2.5">
            <div>
              <span className="font-display text-[20px] font-bold leading-none text-ink">Index</span>
              <span className="mono ml-2 text-[12px] tracking-[0.04em] uppercase text-dim">Checked {checked}</span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="mono flex h-11 items-center px-2 text-[12px] font-semibold tracking-[0.06em] uppercase text-ink cursor-pointer"
            >
              Close ×
            </button>
          </div>

          <nav aria-label="Main" className="mt-4 space-y-5">
            {sections.map((sec) => (
              <div key={sec.num}>
                <p className="mono mb-1.5 flex items-center gap-2 text-[12px] font-semibold tracking-[0.06em] uppercase text-dim">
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
                          {e.meta && <span className="mono shrink-0 text-[12px] text-accent">{e.meta}</span>}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </nav>

          {installable ? (
            <button
              type="button"
              onClick={() => install()}
              className="mono mt-5 flex h-11 w-full items-center justify-center gap-2 rounded-[2px] border border-ink bg-surface text-[12px] font-semibold tracking-[0.06em] uppercase text-ink cursor-pointer"
              data-track="install-app"
            >
              <Icon name="install" className="h-4 w-4" />
              Install app
            </button>
          ) : iosTip ? (
            <div className="mt-5 rounded-[2px] border border-line bg-surface px-3 py-2.5">
              <p className="mono text-[12px] font-semibold tracking-[0.06em] uppercase text-accent">Install on iPhone</p>
              <p className="mt-1 flex items-center gap-1.5 font-sans text-[13px] leading-snug text-muted">
                <Icon name="share" className="h-3.5 w-3.5 shrink-0 text-ink" />
                <span>Tap Share, then &ldquo;Add to Home Screen&rdquo;.</span>
              </p>
            </div>
          ) : null}

          <div className="mt-6 flex items-center justify-between border-t border-line pt-4">
            <span className="mono text-[12px] tracking-[0.06em] uppercase text-dim">Appearance</span>
            <ThemeToggle />
          </div>
        </div>
      </div>
    </>
  );
}
