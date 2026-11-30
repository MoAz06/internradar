import type { Metadata } from "next";

type Alternates = NonNullable<Metadata["alternates"]>;

/** A page's own address for search engines, with the RSS feed. They go together, because a page that sets one of them
 * itself loses the other from the layout. `more` is for the same page in another language, or for another feed. */
export function alternates(path: string, more: Alternates = {}): Alternates {
  return { canonical: path, types: { "application/rss+xml": "/feed.xml" }, ...more };
}

/** What every page has: its own address, and an Open Graph and X card with its newspaper preview image from app/og. */
export function og(title: string, description: string, image: string, path: string): { alternates: Alternates } & Pick<Metadata, "openGraph" | "twitter"> {
  return {
    alternates: alternates(path),
    openGraph: { title, description, url: `https://internradar.eu${path}`, siteName: "internradar", type: "website", images: [{ url: `/og/${image}.png`, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title, description, images: [`/og/${image}.png`] },
  };
}
