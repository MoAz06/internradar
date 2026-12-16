import type { Metadata } from "next";
import Link from "@/components/Link";
import Section from "@/components/Section";
import { alternates } from "@/lib/og";

/** For an address people and assistants guess from the pattern of the others, while the page lives elsewhere. */
export function movedMetadata(to: string, title: string): Metadata {
  return { title, robots: { index: false, follow: true }, alternates: alternates(to) };
}

/** Sends the browser on to the real page at once, with a plain link for anything that doesn't follow the refresh. */
export default function Moved({ to, title }: { to: string; title: string }) {
  return (
    <Section className="py-24">
      <meta httpEquiv="refresh" content={`0; url=${to}`} />
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="mt-2 text-sm text-muted">
        This page is at{" "}
        <Link href={to} className="link">
          internradar.eu{to}
        </Link>
        .
      </p>
    </Section>
  );
}
