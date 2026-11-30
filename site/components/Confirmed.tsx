"use client";

import { useEffect, useState, type ReactNode } from "react";

/** After someone confirms the weekly email, Buttondown sends them to /edition/?ref=confirmed. */
function useConfirmed() {
  const [confirmed, setConfirmed] = useState(false);
  useEffect(() => {
    setConfirmed(new URLSearchParams(window.location.search).get("ref") === "confirmed");
  }, []);
  return confirmed;
}

/** Leaves out the form to sign up for someone who just did. */
export function UnlessConfirmed({ children }: { children: ReactNode }) {
  return useConfirmed() ? null : children;
}

/** Tells them it worked. */
export default function Confirmed() {
  if (!useConfirmed()) return null;
  return (
    <p role="status" className="mb-6 border-l-4 border-accent bg-surface px-4 py-3 text-[16px] leading-snug">
      <span className="font-bold">You&apos;re subscribed.</span>{" "}
      Every Monday morning the new edition comes by email. This is this week&apos;s.
    </p>
  );
}
