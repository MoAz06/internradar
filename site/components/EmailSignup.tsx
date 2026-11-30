import Link from "@/components/Link";
import { links } from "@/data/companies";
import { editions } from "@/lib/mailEdition";

/** The Buttondown sign-up form: which edition, the address and a button. The edition goes to Buttondown as a tag,
 * so each reader only gets the email for their country (scripts/mail-edition.mts). Renders nothing while there is no newsletter. */
export default function EmailSignup({
  id,
  track,
  edition = "All of Europe",
  className = "",
  note = true,
  narrow = false,
}: {
  id: string;
  track: string;
  edition?: string;
  className?: string;
  /** false where the text around the form already says where the address goes */
  note?: boolean;
  /** true in a column too narrow for the button next to the field: it goes below, as on a phone */
  narrow?: boolean;
}) {
  if (!links.newsletter) return null;
  return (
    <form
      action={`https://buttondown.com/api/emails/embed-subscribe/${links.newsletter}`}
      method="post"
      target="_blank"
      className={`max-w-[460px] ${className}`}
      data-track={track}
    >
      {links.mailEditions && (
        <>
          <label htmlFor={`${id}-edition`} className="mono block text-[12px] font-medium tracking-[0.06em] uppercase text-muted">
            Edition
          </label>
          <select
            id={`${id}-edition`}
            name="tag"
            defaultValue={edition}
            className="mt-1 mb-2 block h-11 w-full rounded-[2px] border border-ink bg-bg px-3 text-[16px] text-ink"
          >
            {editions.map((e) => (
              <option key={e.code} value={e.tag}>
                {e.tag}
              </option>
            ))}
          </select>
        </>
      )}
      {/* flex-1 on the field only next to the button: above it, flex-1 sets the height and the field ends up 21px high */}
      <div className={`flex flex-col gap-2 ${narrow ? "" : "sm:flex-row"}`}>
        <label htmlFor={id} className="sr-only">
          Your email
        </label>
        <input
          id={id}
          type="email"
          name="email"
          required
          placeholder="you@university.edu"
          className={`h-11 min-w-0 rounded-[2px] border border-ink bg-bg px-3 text-[16px] text-ink placeholder:text-dim ${narrow ? "" : "sm:flex-1"}`}
        />
        <button
          type="submit"
          className="mono h-11 shrink-0 rounded-[2px] bg-ink px-4 text-[12px] font-semibold tracking-[0.07em] uppercase text-bg transition-opacity hover:opacity-90 cursor-pointer"
        >
          Subscribe
        </button>
      </div>
      {/* said where the address goes at the moment it's asked for */}
      {note && (
        <p className="mt-1.5 text-[13px] leading-snug text-dim">
          Your address goes to Buttondown, which sends the email. One a week, unsubscribe any time.{" "}
          <Link href="/privacy/" className="link">
            Privacy
          </Link>
        </p>
      )}
    </form>
  );
}
