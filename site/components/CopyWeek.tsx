"use client";

import { useState } from "react";

/** One button that puts a ready-made message on the clipboard, for a WhatsApp or Signal group. When the browser
 * refuses the clipboard, the text appears in a box to copy by hand. */
export default function CopyWeek({ text, track, className = "" }: { text: string; track: string; className?: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
      setTimeout(() => setState((s) => (s === "copied" ? "idle" : s)), 3000);
    } catch {
      setState("failed");
    }
  };

  return (
    <div className={className}>
      <button
        type="button"
        onClick={copy}
        data-track={track}
        className="mono flex h-11 items-center gap-1.5 rounded-[2px] border border-line bg-surface px-3.5 text-[12px] font-semibold tracking-[0.06em] uppercase text-ink transition-colors hover:border-ink cursor-pointer"
      >
        {state === "copied" ? "Copied" : "Copy for your group chat"}
      </button>
      <p aria-live="polite" className="sr-only">
        {state === "copied" ? "The message is on your clipboard." : ""}
      </p>
      {state === "failed" && (
        <textarea
          readOnly
          value={text}
          rows={8}
          aria-label="The message to copy"
          onFocus={(e) => e.currentTarget.select()}
          className="mt-2 w-full max-w-[560px] rounded-[2px] border border-line bg-surface p-2 font-sans text-[14px] leading-[1.5] text-ink"
        />
      )}
    </div>
  );
}
