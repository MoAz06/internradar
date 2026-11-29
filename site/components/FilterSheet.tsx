"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { fields } from "@/lib/items";
import { levels, type Level } from "@/lib/eligibility";

export const FILTERS_EVENT = "internradar:filters";

type Status = "open" | "soon" | "new" | "all";
export type SheetFilters = {
  status: Status;
  kind: string;
  field: string;
  level: Level | "";
  visa: boolean;
  english: boolean;
  noClearance: boolean;
  relocation: boolean;
  /** a test tool by name, "none" for roles whose company names none, "" for all */
  test: string;
  /** only the roles that fit the profile set on /profile/ */
  fit: boolean;
  saved: boolean;
};

function Cell({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`min-h-10 rounded-[2px] border px-3 py-1.5 font-sans text-[13.5px] whitespace-nowrap transition-colors cursor-pointer ${
        on
          ? "border-ink bg-ink font-semibold text-bg"
          : "border-line bg-surface text-ink hover:border-ink"
      }`}
    >
      {children}
    </button>
  );
}

function GroupHead({ num, title }: { num: string; title: string }) {
  return (
    <p className="mono mb-2 flex items-center gap-2 text-[10.5px] tracking-[0.1em] uppercase">
      <span className="text-dim">{num}</span>
      <span className="font-semibold text-ink">{title}</span>
    </p>
  );
}

/** Editorial Filter Sheet: sticky header with Reset + × close, numbered sections with sharp 2px toggle cells,
 * and sticky full-width ink footer bar. */
export default function FilterSheet({
  f,
  set,
  count,
  counts,
  profile,
  on,
  saved,
  tools,
  onCalendar,
  onCopyLink,
  triggerClassName = "",
}: {
  f: SheetFilters;
  set: (patch: Partial<SheetFilters>) => void;
  count: number;
  counts: { open: number; soon: number; new: number };
  profile: string | null;
  on: number;
  saved: number;
  tools: { name: string; count: number }[];
  onCalendar: () => void;
  onCopyLink: () => void;
  triggerClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number; t: number; locked: "v" | "ignore" | null } | null>(null);
  const dragRef = useRef(0);

  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener(FILTERS_EVENT, onOpen);
    return () => window.removeEventListener(FILTERS_EVENT, onOpen);
  }, []);

  useEffect(() => {
    if (!open) return;
    const back = button.current;
    document.body.style.overflow = "hidden";
    const raf = requestAnimationFrame(() => sheet.current?.focus({ preventScroll: true }));
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
      if (e.key !== "Tab" || !sheet.current) return;
      const all = [...sheet.current.querySelectorAll<HTMLElement>("a, button, select")];
      const first = all[0];
      const last = all[all.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === sheet.current)) {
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
    if (!open || window.innerWidth >= 768 || e.touches.length !== 1) return;
    const inBody = body.current?.contains(e.target as Node);
    // Allow dragging down from the header anytime, or from the body only when scrolled to the very top
    if (inBody && (body.current?.scrollTop ?? 0) > 0) return;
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
    if (s.locked === null && (Math.abs(dy) > 8 || Math.abs(dx) > 8)) {
      s.locked = dy > 0 && Math.abs(dy) > Math.abs(dx) * 1.2 ? "v" : "ignore";
    }
    if (s.locked === "v") {
      const next = Math.max(0, dy);
      dragRef.current = next;
      setDragging(true);
      setDragY(next);
    }
  };

  const onTouchEnd = () => {
    const s = touch.current;
    touch.current = null;
    if (!s || s.locked !== "v") return;
    const dist = dragRef.current;
    const vy = dist / Math.max(1, Date.now() - s.t);
    setDragging(false);
    setDragY(0);
    dragRef.current = 0;
    if (dist > 84 || (dist > 28 && vy > 0.35)) setOpen(false);
  };

  const countBadge = on > 0 ? ` · ${String(on).padStart(2, "0")}` : "";

  return (
    <>
      <button
        ref={button}
        type="button"
        onClick={() => setOpen(true)}
        aria-expanded={open}
        aria-controls="filters"
        className={`mono flex h-11 shrink-0 items-center justify-center gap-1.5 bg-ink px-4 text-[11px] font-semibold tracking-[0.07em] uppercase text-bg transition-opacity hover:opacity-90 cursor-pointer ${triggerClassName}`}
        data-track="filters-open"
      >
        Filters{countBadge}
      </button>

      <div
        aria-hidden={!open}
        inert={!open}
        className={`fixed inset-0 z-50 ${open ? "pointer-events-auto" : "pointer-events-none"}`}
      >
        <button
          type="button"
          tabIndex={-1}
          aria-hidden="true"
          onClick={() => setOpen(false)}
          style={dragging ? { opacity: Math.max(0, 1 - dragY / 360) } : undefined}
          className={`absolute inset-0 h-full w-full bg-black/55 ${
            dragging ? "" : "transition-opacity duration-200 ease-out"
          } ${open ? "opacity-100" : "opacity-0"}`}
        />
        <div
          ref={sheet}
          id="filters"
          role="dialog"
          aria-modal="true"
          aria-labelledby="filters-title"
          tabIndex={-1}
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
          onTouchCancel={onTouchEnd}
          style={dragging ? { transform: `translateY(${dragY}px)` } : undefined}
          className={`absolute inset-x-0 bottom-0 flex max-h-[88vh] flex-col border-t-2 border-ink bg-bg will-change-transform focus:outline-none md:inset-x-auto md:top-[6vh] md:bottom-auto md:left-1/2 md:max-h-[86vh] md:w-[560px] md:-translate-x-1/2 md:rounded-[2px] md:border md:border-ink md:shadow-2xl ${
            dragging ? "" : "transition-[transform,opacity] duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
          } ${
            open
              ? "translate-y-0 opacity-100"
              : "translate-y-full opacity-0 md:translate-y-3"
          }`}
        >
          {/* Sticky Header + mobile swipe grab bar */}
          <div className="shrink-0 border-b border-ink bg-surface px-5 pt-2 pb-3.5 md:pt-3.5">
            <div className="mx-auto mb-2.5 h-1 w-9 bg-line md:hidden" aria-hidden="true" />
            <div className="flex items-center justify-between">
              <h2 id="filters-title" className="font-display text-[20px] leading-none font-bold text-ink">
                Filters
              </h2>
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() =>
                    set({
                      status: "open",
                      field: "",
                      level: "",
                      visa: false,
                      english: false,
                      noClearance: false,
                      relocation: false,
                      test: "",
                      fit: false,
                      saved: false,
                    })
                  }
                  className="mono h-9 px-1 text-[11px] font-semibold tracking-[0.08em] uppercase text-accent hover:underline cursor-pointer"
                >
                  Reset
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close filters"
                  className="mono flex h-9 w-9 items-center justify-center rounded-[2px] border border-line text-[16px] text-ink hover:border-ink cursor-pointer"
                >
                  ×
                </button>
              </div>
            </div>
          </div>

          {/* Scrollable Body */}
          <div ref={body} className="flex-1 space-y-5 overflow-y-auto overscroll-contain px-5 py-4">
              {/* Profile Match Callout */}
              <div className="rounded-[2px] border border-line bg-surface p-3.5">
                {profile ? (
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="mono text-[10px] font-semibold tracking-[0.1em] uppercase text-accent">
                        Match to profile
                      </p>
                      <p className="mt-1 font-sans text-[13.5px] font-medium text-ink">{profile}</p>
                      <Link href="/profile/" className="mono mt-1.5 inline-block text-[10.5px] tracking-[0.06em] uppercase text-link underline underline-offset-2">
                        Edit profile →
                      </Link>
                    </div>
                    <button
                      type="button"
                      aria-pressed={f.fit}
                      onClick={() => set({ fit: !f.fit })}
                      className={`mono h-9 shrink-0 rounded-[2px] px-3 text-[10.5px] font-semibold tracking-[0.08em] uppercase cursor-pointer ${
                        f.fit ? "bg-accent text-bg" : "border border-ink text-ink hover:bg-raised"
                      }`}
                    >
                      {f.fit ? "On" : "Off"}
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-sans text-[13.5px] leading-[1.45] text-muted">
                      Set your study level, countries and visa once — the list starts with roles that fit you.
                    </p>
                    <Link
                      href="/profile/"
                      className="mono shrink-0 rounded-[2px] border border-ink px-3 py-2 text-[10.5px] font-semibold tracking-[0.07em] uppercase text-ink hover:bg-ink hover:text-bg"
                      data-track="profile-from-sheet"
                    >
                      Set profile
                    </Link>
                  </div>
                )}
              </div>

              <div>
                <GroupHead num="01" title="Status" />
                <div className="flex flex-wrap gap-2">
                  {(["open", "soon", "new", "all"] as Status[]).map((s) => (
                    <Cell key={s} on={f.status === s} onClick={() => set({ status: s })}>
                      {s === "open"
                        ? `Open · ${counts.open}`
                        : s === "soon"
                          ? `Opening soon · ${counts.soon}`
                          : s === "new"
                            ? `New · ${counts.new}`
                            : "All incl. closed"}
                    </Cell>
                  ))}
                </div>
              </div>

              <div>
                <GroupHead num="02" title="Field" />
                <div className="flex flex-wrap gap-2">
                  {fields.map((x) => (
                    <Cell key={x} on={f.field === x} onClick={() => set({ field: f.field === x ? "" : x })}>
                      {x}
                    </Cell>
                  ))}
                </div>
              </div>

              <div>
                <GroupHead num="03" title="Study level" />
                <div className="flex flex-wrap gap-2">
                  {levels.map((l) => (
                    <Cell key={l.value} on={f.level === l.value} onClick={() => set({ level: f.level === l.value ? "" : l.value })}>
                      {l.label}
                    </Cell>
                  ))}
                </div>
                <p className="mt-1.5 font-sans text-[12px] text-dim">Roles that name no level stay in.</p>
              </div>

              <div>
                <GroupHead num="04" title="Visa, clearance & language" />
                <div className="flex flex-wrap gap-2">
                  <Cell on={f.visa} onClick={() => set({ visa: !f.visa })}>
                    I need a visa
                  </Cell>
                  <Cell on={f.noClearance} onClick={() => set({ noClearance: !f.noClearance })}>
                    No security clearance
                  </Cell>
                  <Cell on={f.english} onClick={() => set({ english: !f.english })}>
                    English only
                  </Cell>
                  <Cell on={f.relocation} onClick={() => set({ relocation: !f.relocation })}>
                    Relocation / housing help
                  </Cell>
                </div>
                <p className="mt-1.5 font-sans text-[12px] text-dim">
                  Hides roles that say they don&apos;t sponsor, need clearance, or ask for another language.
                </p>
              </div>

              {tools.length > 0 && (
                <div>
                  <GroupHead num="05" title="Online test tool" />
                  <div className="flex flex-wrap gap-2">
                    {tools.map((t) => (
                      <Cell key={t.name} on={f.test === t.name} onClick={() => set({ test: f.test === t.name ? "" : t.name })}>
                        {t.name} · {t.count}
                      </Cell>
                    ))}
                    <Cell on={f.test === "none"} onClick={() => set({ test: f.test === "none" ? "" : "none" })}>
                      No tool named
                    </Cell>
                  </div>
                  <p className="mt-1.5 font-sans text-[12px] text-dim">
                    From the hiring steps each company describes. No tool named doesn&apos;t mean there is no test.
                  </p>
                </div>
              )}

              <div>
                <GroupHead num={tools.length > 0 ? "06" : "05"} title="Saved roles" />
                {saved ? (
                  <>
                    <div className="flex flex-wrap gap-2">
                      <Cell on={f.saved} onClick={() => set({ saved: !f.saved })}>
                        Only saved · {saved}
                      </Cell>
                    </div>
                    <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 font-sans text-[13.5px]">
                      <Link href="/mine/" className="link flex h-9 items-center" data-track="to-mine">
                        My applications
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          onCalendar();
                          setOpen(false);
                        }}
                        className="link h-9 cursor-pointer"
                        data-track="saved-calendar"
                      >
                        To my calendar
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onCopyLink();
                          setOpen(false);
                        }}
                        className="link h-9 cursor-pointer"
                        data-track="saved-link"
                      >
                        Open on another device
                      </button>
                    </p>
                  </>
                ) : (
                  <p className="font-sans text-[13.5px] leading-[1.45] text-muted">
                    Tap the bookmark next to any role to keep it here.
                  </p>
                )}
              </div>
            </div>

          {/* Sticky Full-Width Ink Footer */}
          <div className="shrink-0 border-t border-ink bg-surface px-5 py-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="mono h-11 w-full rounded-[2px] bg-ink text-[11.5px] font-semibold tracking-[0.08em] uppercase text-bg transition-opacity hover:opacity-90 cursor-pointer"
            >
              Show {count} {count === 1 ? "matching role" : "matching roles"} →
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
