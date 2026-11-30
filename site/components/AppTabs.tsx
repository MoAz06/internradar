"use client";

import Link from "@/components/Link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { readSaved, SAVED_EVENT, SAVED_KEY } from "@/lib/mine";
import { INDEX_EVENT, INDEX_STATE_EVENT } from "@/components/MobileNav";

const TABS = [
  { dest: "/", label: "Roles" },
  { dest: "/today/", label: "Today" },
  { dest: "explore", label: "Explore" },
  { dest: "/mine/", label: "Saved" },
  { dest: "/profile/", label: "Profile" },
] as const;

function insideHorizontalScroller(target: EventTarget | null): boolean {
  let el = target instanceof Element ? target : null;
  while (el && el !== document.body) {
    const tag = el.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
    const style = getComputedStyle(el);
    if ((style.overflowX === "auto" || style.overflowX === "scroll") && el.scrollWidth > el.clientWidth + 2) {
      return true;
    }
    el = el.parentElement;
  }
  return false;
}

/** Bottom navigation bar on phones: Roles, Today, Explore, Saved, Profile, with swipe navigation and tap-to-top. */
export default function AppTabs() {
  const path = usePathname();
  const router = useRouter();
  const [saved, setSaved] = useState(0);
  const [indexOpen, setIndexOpen] = useState(false);
  const [swipeHint, setSwipeHint] = useState<{ side: "left" | "right"; label: string; ready: boolean } | null>(null);

  useEffect(() => {
    const read = () => setSaved(readSaved().length);
    read();
    const onStorage = (e: StorageEvent) => e.key === SAVED_KEY && read();
    const onIndexState = (e: Event) => setIndexOpen(Boolean((e as CustomEvent<boolean>).detail));
    window.addEventListener(SAVED_EVENT, read);
    window.addEventListener("storage", onStorage);
    window.addEventListener(INDEX_STATE_EVENT, onIndexState);
    return () => {
      window.removeEventListener(SAVED_EVENT, read);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(INDEX_STATE_EVENT, onIndexState);
    };
  }, []);

  const isRoles = path === "/";
  const isToday = path.startsWith("/today/");
  const isSaved = path.startsWith("/mine/");
  const isProfile = path.startsWith("/profile/");
  const isExplore = !isRoles && !isToday && !isSaved && !isProfile;
  const activeIndex = isRoles ? 0 : isToday ? 1 : isExplore ? 2 : isSaved ? 3 : 4;

  useEffect(() => {
    let start: { x: number; y: number; t: number; locked: "h" | "v" | null; loaded?: string } | null = null;

    const onStart = (e: TouchEvent) => {
      if (window.innerWidth >= 768 || e.touches.length !== 1) return;
      if (document.body.style.overflow === "hidden") return;
      const t = e.touches[0];
      if (t.clientX < 28 || t.clientX > window.innerWidth - 28) return;
      if (insideHorizontalScroller(e.target)) return;
      start = { x: t.clientX, y: t.clientY, t: Date.now(), locked: null };
    };

    const onMove = (e: TouchEvent) => {
      if (!start || e.touches.length !== 1) return;
      if (document.body.style.overflow === "hidden") {
        start = null;
        setSwipeHint(null);
        return;
      }
      const t = e.touches[0];
      const dx = t.clientX - start.x;
      const dy = t.clientY - start.y;
      if (start.locked === null && (Math.abs(dx) > 12 || Math.abs(dy) > 12)) {
        start.locked = Math.abs(dx) > Math.abs(dy) * 1.4 ? "h" : "v";
      }
      if (start.locked !== "h") return;
      const nextIndex = dx < 0 ? activeIndex + 1 : activeIndex - 1;
      if (nextIndex < 0 || nextIndex >= TABS.length) {
        setSwipeHint(null);
        return;
      }
      if (Math.abs(dx) >= 20) {
        const { dest, label } = TABS[nextIndex];
        // the page starts loading with the hint, so it's there when the swipe ends
        if (dest !== "explore" && start.loaded !== dest) {
          start.loaded = dest;
          router.prefetch(dest);
        }
        setSwipeHint({ side: dx < 0 ? "right" : "left", label, ready: Math.abs(dx) >= 64 });
      } else {
        setSwipeHint(null);
      }
    };

    const onEnd = (e: TouchEvent) => {
      setSwipeHint(null);
      if (!start || e.changedTouches.length !== 1) {
        start = null;
        return;
      }
      const s = start;
      start = null;
      if (s.locked === "v" || document.body.style.overflow === "hidden") return;
      const t = e.changedTouches[0];
      const dx = t.clientX - s.x;
      const dy = t.clientY - s.y;
      const absX = Math.abs(dx);
      const absY = Math.abs(dy);
      const vx = absX / Math.max(1, Date.now() - s.t);

      const isSwipe = (absX >= 64 && absX > absY * 1.6) || (absX >= 42 && vx > 0.45 && absX > absY * 1.8);
      if (!isSwipe) return;

      const nextIndex = dx < 0 ? activeIndex + 1 : activeIndex - 1;
      if (nextIndex < 0 || nextIndex >= TABS.length) return;

      const { dest } = TABS[nextIndex];
      if (dest === "explore") {
        window.dispatchEvent(new Event(INDEX_EVENT));
      } else {
        router.push(dest);
      }
    };

    const onCancel = () => {
      start = null;
      setSwipeHint(null);
    };

    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: true });
    window.addEventListener("touchend", onEnd, { passive: true });
    window.addEventListener("touchcancel", onCancel, { passive: true });
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", onCancel);
    };
  }, [activeIndex, router]);

  /** Tapping the already-active tab scrolls smoothly to the top; on Roles at the top, focuses search. */
  const onActiveTap = (e: React.MouseEvent, active: boolean, focusSearch = false) => {
    if (!active) return;
    e.preventDefault();
    if (window.scrollY > 24) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else if (focusSearch) {
      document.getElementById("role-search")?.focus();
    }
  };

  const cell = (on: boolean) =>
    `mono flex min-h-12 items-center justify-center border-t-2 px-0.5 py-1 text-center text-[12px] leading-tight tracking-[0.02em] transition-colors ${
      on ? "border-accent font-semibold text-accent" : "border-transparent font-medium text-muted hover:text-ink"
    }`;

  return (
    <>
      {swipeHint && (
        <div
          aria-hidden="true"
          className={`mono pointer-events-none fixed top-1/2 z-40 -translate-y-1/2 rounded-[2px] border px-2.5 py-1.5 text-[12px] font-semibold tracking-[0.06em] uppercase shadow-md md:hidden ${
            swipeHint.side === "right" ? "right-2" : "left-2"
          } ${
            swipeHint.ready
              ? "border-ink bg-ink text-bg"
              : "border-ink bg-surface text-ink"
          }`}
        >
          {swipeHint.side === "left" ? `← ${swipeHint.label}` : `${swipeHint.label} →`}
        </div>
      )}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-ink bg-surface pb-[env(safe-area-inset-bottom)] md:hidden print:hidden"
      >
        <Link
          href="/"
          aria-current={isRoles ? "page" : undefined}
          onClick={(e) => onActiveTap(e, isRoles, true)}
          className={cell(isRoles)}
        >
          Roles
        </Link>
        <Link
          href="/today/"
          aria-current={isToday ? "page" : undefined}
          onClick={(e) => onActiveTap(e, isToday)}
          className={cell(isToday)}
        >
          Today
        </Link>
        <button
          type="button"
          aria-expanded={indexOpen}
          aria-controls="menu"
          onClick={() => window.dispatchEvent(new Event(INDEX_EVENT))}
          className={`${cell(isExplore || indexOpen)} cursor-pointer`}
        >
          Explore
        </button>
        <Link
          href="/mine/"
          aria-current={isSaved ? "page" : undefined}
          aria-label={saved > 0 ? `My applications, ${saved} saved` : "My applications"}
          onClick={(e) => onActiveTap(e, isSaved)}
          data-track="to-mine"
          className={cell(isSaved)}
        >
          {saved > 0 ? `Saved ${saved}` : "Saved"}
        </Link>
        <Link
          href="/profile/"
          aria-current={isProfile ? "page" : undefined}
          onClick={(e) => onActiveTap(e, isProfile)}
          className={cell(isProfile)}
        >
          Profile
        </Link>
      </nav>
    </>
  );
}
