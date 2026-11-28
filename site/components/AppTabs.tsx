"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { readSaved, SAVED_EVENT, SAVED_KEY } from "@/lib/mine";
import { INDEX_EVENT } from "@/components/MobileNav";

/** Bottom navigation bar on phones: Roles, Today, Explore, Saved, Profile. */
export default function AppTabs() {
  const path = usePathname();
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
