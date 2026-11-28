"use client";

import { useEffect, useState } from "react";
import { THEME_KEY as KEY } from "@/lib/theme";

type Theme = "light" | "dark";
const paper: Record<Theme, string> = { light: "#f4efe6", dark: "#121513" };

const system = (): Theme => (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");

/** The browser bar takes the page colour too. */
function paintBar(t: Theme) {
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", paper[t]));
}

/** Sharp editorial light/dark switch. Without a pick the site follows the system; picking the system's own theme goes back to following it. */
export default function ThemeToggle({ className = "", compact = false }: { className?: string; compact?: boolean }) {
  const [theme, setTheme] = useState<Theme | null>(null);

  useEffect(() => {
    const picked = document.documentElement.dataset.theme as Theme | undefined;
    const t = picked ?? system();
    setTheme(t);
    if (picked) paintBar(t);
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const onSystem = () => {
      if (!document.documentElement.dataset.theme) setTheme(system());
    };
    mq.addEventListener("change", onSystem);
    return () => mq.removeEventListener("change", onSystem);
  }, []);

  const pick = (t: Theme) => {
    const root = document.documentElement;
    try {
      if (t === system()) {
        delete root.dataset.theme;
        localStorage.removeItem(KEY);
      } else {
        root.dataset.theme = t;
        localStorage.setItem(KEY, t);
      }
    } catch {
      // blocked storage: the pick holds until the page closes
      root.dataset.theme = t;
    }
    paintBar(t);
    setTheme(t);
  };

  if (compact) {
    const next: Theme = theme === "dark" ? "light" : "dark";
    return (
      <button
        type="button"
        onClick={() => pick(next)}
        aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
        className={`mono flex h-11 items-center px-2 text-[10.5px] font-semibold tracking-[0.09em] uppercase text-ink hover:text-accent cursor-pointer ${className}`}
      >
        {theme === "dark" ? "LIGHT" : "DARK"}
      </button>
    );
  }

  const button = (t: Theme, text: string, label: string, borderLeft = false) => (
    <button
      type="button"
      onClick={() => pick(t)}
      aria-pressed={theme === t}
      aria-label={label}
      title={label}
      className={`mono flex h-8 items-center justify-center px-2.5 text-[10.5px] tracking-[0.08em] uppercase cursor-pointer max-md:h-10 max-md:px-3 ${
        borderLeft ? "border-l border-line" : ""
      } ${theme === t ? "bg-ink font-semibold text-bg" : "text-muted hover:text-ink"}`}
    >
      {text}
    </button>
  );

  return (
    <div role="group" aria-label="Theme" className={`inline-flex items-center rounded-[2px] border border-ink bg-surface ${className}`}>
      {button("light", "Light", "Light theme")}
      {button("dark", "Dark", "Dark theme", true)}
    </div>
  );
}
