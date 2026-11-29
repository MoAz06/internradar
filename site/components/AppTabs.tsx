"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { readSaved, SAVED_EVENT, SAVED_KEY } from "@/lib/mine";
import { INDEX_EVENT } from "@/components/MobileNav";

const TABS = ["/", "/today/", "explore", "/mine/", "/profile/"] as const;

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

/** Bottom navigation bar on phones: Roles, Today, Explore, Saved, Profile, with horizontal swipe navigation between tabs. */
export default function AppTabs() {
  const path = usePathname();
  const router = useRouter();
  const [saved, setSaved] = useState(0);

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

  const isRoles = path === "/";
  const isToday = path.startsWith("/today/");
  const isSaved = path.startsWith("/mine/");
  const isProfile = path.startsWith("/profile/");
  const isExplore = !isRoles && !isToday && !isSaved && !isProfile;
  const activeIndex = isRoles ? 0 : isToday ? 1 : isExplore ? 2 : isSaved ? 3 : 4;

  useEffect(() => {
    let start: { x: number; y: number; t: number } | null = null;

    const onStart = (e: TouchEvent) => {
      if (window.innerWidth >= 768 || e.touches.length !== 1) return;
      if (document.body.style.overflow === "hidden") return;
      const t = e.touches[0];
      // Leave screen edges free for browser back/forward gestures
      if (t.clientX < 28 || t.clientX > window.innerWidth - 28) return;
      if (insideHorizontalScroller(e.target)) return;
      start = { x: t.clientX, y: t.clientY, t: Date.now() };
    };

    const onEnd = (e: TouchEvent) => {
      if (!start || e.changedTouches.length !== 1) {
        start = null;
        return;
      }
      const s = start;
      start = null;
      if (document.body.style.overflow === "hidden") return;
      const t = e.changedTouches[0];
      const dx = t.clientX - s.x;
      const dy = t.clientY - s.y;
      const absX = Math.abs(dx);
      const absY = Math.abs(dy);
      const vx = absX / Math.max(1, Date.now() - s.t);

      const isSwipe = (absX >= 64 && absX > absY * 1.6) || (absX >= 42 && vx > 0.45 && absX > absY * 1.8);
      if (!isSwipe) return;

      // Finger moving right-to-left (dx < 0) advances to the tab on the right; left-to-right (dx > 0) goes left
      const nextIndex = dx < 0 ? activeIndex + 1 : activeIndex - 1;
      if (nextIndex < 0 || nextIndex >= TABS.length) return;

      const dest = TABS[nextIndex];
      if (dest === "explore") {
        window.dispatchEvent(new Event(INDEX_EVENT));
      } else {
        router.push(dest);
      }
    };

    const onCancel = () => {
      start = null;
    };

    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchend", onEnd, { passive: true });
    window.addEventListener("touchcancel", onCancel, { passive: true });
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", onCancel);
    };
  }, [activeIndex, router]);

  const cell = (on: boolean) =>
    `mono flex h-12 items-center justify-center border-t-2 text-[10px] tracking-[0.06em] uppercase transition-colors ${
      on ? "border-accent font-semibold text-accent" : "border-transparent font-medium text-muted hover:text-ink"
    }`;

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-ink bg-surface pb-[env(safe-area-inset-bottom)] md:hidden print:hidden"
    >
      <Link href="/" aria-current={isRoles ? "page" : undefined} className={cell(isRoles)}>
        Roles
      </Link>
      <Link href="/today/" aria-current={isToday ? "page" : undefined} className={cell(isToday)}>
        Today
      </Link>
      <button
        type="button"
        onClick={() => window.dispatchEvent(new Event(INDEX_EVENT))}
        className={`${cell(isExplore)} cursor-pointer`}
      >
        Explore
      </button>
      <Link href="/mine/" aria-current={isSaved ? "page" : undefined} data-track="to-mine" className={cell(isSaved)}>
        {saved > 0 ? `Saved · ${saved}` : "Saved"}
      </Link>
      <Link href="/profile/" aria-current={isProfile ? "page" : undefined} className={cell(isProfile)}>
        Profile
      </Link>
    </nav>
  );
}
