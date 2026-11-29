import type { Metadata } from "next";
import CountryLocal, { french, localMetadata } from "@/components/CountryLocal";

// France in French. /stages/ is already the Dutch page, so this one names the country.

export function generateMetadata(): Metadata {
  return localMetadata(french);
}

export default function StagesFrancePage() {
  return <CountryLocal t={french} />;
}
