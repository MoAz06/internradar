import Moved, { movedMetadata } from "@/components/Moved";

// The Netherlands keeps its short link /nl/, but every other country is under /countries/, so this address is
// the one people and assistants guess.

const to = "/nl/";
const title = "Tech internships in the Netherlands";

export const metadata = movedMetadata(to, title);

export default function NetherlandsCountryPage() {
  return <Moved to={to} title={title} />;
}
