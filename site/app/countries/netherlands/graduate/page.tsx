import Moved, { movedMetadata } from "@/components/Moved";

// The guessed address of /nl/graduate/, like /countries/<country>/graduate/ for the other countries.

const to = "/nl/graduate/";
const title = "Graduate jobs in the Netherlands";

export const metadata = movedMetadata(to, title);

export default function NetherlandsGraduatePage() {
  return <Moved to={to} title={title} />;
}
