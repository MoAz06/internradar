import Link from "next/link";
import FeedbackLink from "@/components/FeedbackLink";
import { links } from "@/data/companies";

export default function Footer() {
  return (
    <footer className="border-t-2 border-ink bg-bg print:hidden">
      <div className="mx-auto flex max-w-[1360px] flex-col gap-3 px-4 py-6 text-[13px] text-dim sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-10">
        <span className="font-sans">
          Made by{" "}
          <a href={links.linkedin} className="link">
            Mohamed Azahrioui
          </a>
          , a CS student in Leiden. Open data, MIT licence.
        </span>
        <span className="flex flex-wrap gap-x-4 gap-y-1.5 font-sans">
          <Link href="/profile/" className="link">
            Profile
          </Link>
          <Link href="/opening-dates/" className="link">
            Opening dates
          </Link>
          <Link href="/reapply/" className="link">
            Re-apply rules
          </Link>
          <Link href="/pay/" className="link">
            Pay
          </Link>
          <Link href="/answers/" className="link">
            Questions, answered
          </Link>
          <Link href="/changes/" className="link">
            What changed
          </Link>
          <Link href="/countries/" className="link">
            By country
          </Link>
          <Link href="/for/" className="link">
            Near your university
          </Link>
          <Link href="/poster/" className="link">
            Poster
          </Link>
          <Link href="/stats/" className="link">
            The season in numbers
          </Link>
          <FeedbackLink className="link" />
          <Link href="/privacy/" className="link">
            Privacy
          </Link>
          <a href={links.repo} className="link">
            GitHub
          </a>
        </span>
      </div>
    </footer>
  );
}
