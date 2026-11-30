"use client";

import { useEffect, useRef, useState } from "react";
import QuickShare from "@/components/QuickShare";
import ShareForm, { type FormCountry } from "@/components/ShareForm";

type Props = { countries: FormCountry[]; endpoint: string; siteKey: string; githubForm: string };

/** The quick form first; the full one, with dates and notes, one tap away. #full opens that one. */
export default function ShareTabs(props: Props) {
  const [tab, setTab] = useState<"quick" | "full">("quick");
  const top = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (location.hash === "#full") setTab("full");
    // with a company in the link (#company=imc) there's no #form to scroll to, so that happens here
    else if (location.hash.startsWith("#company=")) top.current?.scrollIntoView({ behavior: "instant" });
  }, []);

  const toFull = () => {
    setTab("full");
    top.current?.scrollIntoView();
  };
  const tabClass = (on: boolean) =>
    `mono h-11 flex-1 px-4 text-[12px] tracking-[0.05em] uppercase transition-colors sm:flex-none cursor-pointer ${
      on ? "bg-ink font-semibold text-bg" : "text-ink hover:bg-raised"
    }`;

  return (
    <div ref={top} className="scroll-mt-20">
      <div role="tablist" aria-label="Which form" className="mb-6 flex divide-x divide-line rounded-[2px] border border-ink bg-surface sm:inline-flex">
        <button type="button" role="tab" aria-selected={tab === "quick"} onClick={() => setTab("quick")} className={tabClass(tab === "quick")}>
          Quick · 60 sec
        </button>
        <button type="button" role="tab" aria-selected={tab === "full"} onClick={() => setTab("full")} className={tabClass(tab === "full")}>
          Full timeline
        </button>
      </div>
      {tab === "quick" ? <QuickShare {...props} onFull={toFull} /> : <ShareForm {...props} />}
    </div>
  );
}
