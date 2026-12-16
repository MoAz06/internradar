import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Moved, { movedMetadata } from "@/components/Moved";
import { fieldPlacePages, whatTitle } from "@/lib/landing";

// The guessed address of a field in the Netherlands, like /countries/<country>/<field>/ for the other countries.

export const dynamicParams = false;

type Params = { field: string };

const pages = () => fieldPlacePages().filter((p) => p.kind === "country" && p.code === "NL");
const find = (q: Params) => pages().find((p) => p.whatSlug === q.field);

export function generateStaticParams(): Params[] {
  return pages().map((p) => ({ field: p.whatSlug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const p = find(await params);
  return p ? movedMetadata(p.path, `${whatTitle(p)} in the Netherlands`) : {};
}

export default async function NetherlandsFieldPage({ params }: { params: Promise<Params> }) {
  const p = find(await params);
  if (!p) notFound();
  return <Moved to={p.path} title={`${whatTitle(p)} in the Netherlands`} />;
}
