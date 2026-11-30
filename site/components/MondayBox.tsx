import Card from "@/components/Card";
import EmailSignup from "@/components/EmailSignup";
import { links } from "@/data/companies";

/** The Monday email in a box, for the pages people land on from a post. A page can show it twice, next to the text on a
 * wide screen and inside it on a small one, each with its own id so the visit counter tells them apart. */
export default function MondayBox({
  id,
  edition,
  narrow,
  anchor = false,
  className = "",
}: {
  id: string;
  edition?: string;
  narrow?: boolean;
  /** true for the box MondayLink goes to */
  anchor?: boolean;
  className?: string;
}) {
  if (!links.newsletter) return null;
  return (
    <Card id={anchor ? "monday-email" : undefined} className={`max-w-[500px] scroll-mt-16 rounded-[2px] p-4 ${className}`}>
      <h2 className="mono text-[12px] font-semibold tracking-[0.06em] uppercase text-accent">The Monday email</h2>
      <p className="mt-1.5 font-serif text-[14.5px] leading-[1.45] text-muted">
        {`One email on Monday with what closes that week, what is new and what opens soon, ${links.mailEditions ? "for the country you pick" : "in all of Europe"}.`}
      </p>
      <EmailSignup id={id} track={id} edition={edition} narrow={narrow} className="mt-3" />
    </Card>
  );
}

/** The way to the box from the top of the page, on screens where the box is further down, as on the front page. */
export function MondayLink({ className }: { className: string }) {
  if (!links.newsletter) return null;
  return (
    <p className={`mt-2 text-[15px] text-muted ${className}`}>
      Deadlines by email?{" "}
      <a href="#monday-email" className="link">
        Every Monday
      </a>
      .
    </p>
  );
}
