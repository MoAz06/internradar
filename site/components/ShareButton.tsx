"use client";

import Icon from "@/components/Icon";
import { toast } from "@/lib/toast";

/** Shares a role or company page via the OS share sheet on phones, or copies the link on desktop. */
export default function ShareButton({
  title,
  text,
  path,
  compact = false,
}: {
  title: string;
  text: string;
  path: string;
  compact?: boolean;
}) {
  const share = async () => {
    const url = new URL(path, window.location.origin).href;
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      toast("Link copied");
    } catch {
      toast("Copy the address from your browser bar");
    }
  };

  if (compact) {
    return (
      <button
        type="button"
        onClick={share}
        data-track="native-share"
        className="link inline-flex min-h-11 items-center gap-1 font-medium cursor-pointer"
      >
        Share
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={share}
      data-track="native-share"
      className="mono flex h-10 items-center gap-1.5 rounded-[2px] border border-line bg-surface px-3.5 text-[11px] font-semibold tracking-[0.08em] uppercase text-ink transition-colors hover:border-ink cursor-pointer"
    >
      <Icon name="share" className="h-3.5 w-3.5" />
      Share
      <span className="sr-only"> {title}</span>
    </button>
  );
}
