import type { Metadata } from "next";
import Link from "next/link";
import Section from "@/components/Section";
import JsonLd from "@/components/JsonLd";
import { answers, faqSchema, list } from "@/lib/answers";
import { companyCount } from "@/lib/companyNames";
import { longDate } from "@/lib/format";
import { roleHref, type Item } from "@/lib/items";
import { today } from "@/lib/live";
import { og } from "@/lib/og";
import { breadcrumbs } from "@/lib/schema";
import { toolLinks } from "@/lib/testPages";
import { toolWords } from "@/lib/tests";

// The questions people ask a search box or a chatbot, each answered in one plain sentence from the night's data,
// then the list behind it. The sentences come from lib/answers.ts, where /llms.txt and the FAQ schema get them too.

const blurb =
  "Which tech internships in Europe pay the most, which companies let you apply again after a rejection, which online tests they name, which help with moving or housing, which ask for Dutch, German or French, which offer thesis and working-student roles, what opens next and what closes this week. Answered from the list, updated every night.";

export const metadata: Metadata = {
  title: "Internship questions, answered from the data",
  description: blurb,
  alternates: { canonical: "/answers/" },
  ...og("Internship questions, answered", blurb, "stats", "/answers/"),
};

function Question({ id, q, children }: { id: string; q: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-4 border-t-2 border-ink pt-3">
      <h2 className="text-[22px] leading-tight font-bold">{q}</h2>
      <div className="mt-2 max-w-[720px] text-[17px] leading-[1.6]">{children}</div>
    </section>
  );
}

function Roles({ items, note }: { items: Item[]; note?: (x: Item) => string }) {
  return (
    <ul className="mt-3">
      {items.map((x) => (
        <li key={x.key} className="border-t border-line py-2 text-[16px] leading-[1.5] first:border-t-0">
          <Link href={roleHref(x.key)} className="link font-semibold">
            {x.title}
          </Link>{" "}
          at {x.company}, {x.city}
          {note ? <span className="text-muted">. {note(x)}</span> : null}
        </li>
      ))}
    </ul>
  );
}

function Companies({ rows }: { rows: [string, { company: string; city: string; n: number }][]; }) {
  return (
    <ul className="mt-3">
      {rows.map(([slug, v]) => (
        <li key={slug} className="border-t border-line py-2 text-[16px] leading-[1.5] first:border-t-0">
          <Link href={`/companies/${slug}/`} className="link font-semibold">
            {v.company}
          </Link>
          , {v.city}: {v.n} {v.n === 1 ? "role" : "roles"}
        </li>
      ))}
    </ul>
  );
}

export default function AnswersPage() {
  const now = today();
  const d = answers(now);
  const a = Object.fromEntries(d.pairs.map((p) => [p.id, p.a]));
  const q = Object.fromEntries(d.pairs.map((p) => [p.id, p.q]));

  return (
    <Section className="pt-8 pb-16 sm:pt-10">
      <JsonLd data={breadcrumbs([{ name: "internradar", path: "/" }, { name: "Questions, answered", path: "/answers/" }])} />
      <JsonLd data={faqSchema(d.pairs)} />
      <h1 className="text-[28px] leading-tight font-bold sm:text-[40px]">Internship questions, answered from the data</h1>
      <p className="mt-3 max-w-[720px] text-[17px] leading-[1.6] text-muted">
        Each answer comes from the list as it stood on {longDate(now)}: {d.open.length} roles open at {companyCount(d.open.map((x) => x.company))} companies.
        Every figure links to the role or company it came from.
      </p>

      <div className="mt-8 space-y-8">
        <Question id="pay" q={q.pay}>
          <p>
            {a.pay} The full comparison, per country, is on the{" "}
            <Link href="/pay/" className="link">
              pay page
            </Link>
            .
          </p>
          <Roles items={d.paid} note={(x) => x.pay!.label} />
        </Question>

        <Question id="reapply" q={q.reapply}>
          <p>
            {a.reapply} These rules, word for word with their sources, are on the{" "}
            <Link href="/reapply/" className="link">
              re-apply page
            </Link>
            .
          </p>
          <ul className="mt-3">
            {d.wait.map((r) => (
              <li key={r.slug} className="border-t border-line py-2 text-[16px] leading-[1.5] first:border-t-0">
                <Link href={`/companies/${r.slug}/`} className="link font-semibold">
                  {r.company}
                </Link>
                : {r.rule}
              </li>
            ))}
          </ul>
        </Question>

        <Question id="tests" q={q.tests}>
          <p>
            {a.tests} What each one says about it is on the{" "}
            <Link href="/tests/" className="link">
              page about online tests
            </Link>
            . By tool:
          </p>
          <ul className="mt-3">
            {d.tools.map(([tool, cos]) => (
              <li key={tool} className="border-t border-line py-2 text-[16px] leading-[1.5] first:border-t-0">
                {toolLinks([tool]).length > 0 ? (
                  <Link href={toolLinks([tool])[0].path} className="link font-semibold">
                    {toolWords(tool)}
                  </Link>
                ) : (
                  <span className="font-semibold">{toolWords(tool)}</span>
                )}
                , {cos.size} {cos.size === 1 ? "company" : "companies"}: {list([...cos].sort())}
              </li>
            ))}
          </ul>
        </Question>

        <Question id="opening" q={q.opening}>
          <p>
            {a.opening} Everything on the radar, with what to expect from last season, is on the{" "}
            <Link href="/radar/" className="link">
              radar page
            </Link>
            .
          </p>
          <ul className="mt-3">
            {d.next.map((r) => (
              <li key={`${r.slug}|${r.role}`} className="border-t border-line py-2 text-[16px] leading-[1.5] first:border-t-0">
                <Link href={`/companies/${r.slug}/`} className="link font-semibold">
                  {r.company}
                </Link>
                , {r.role}: {r.opens}
              </li>
            ))}
          </ul>
        </Question>

        <Question id="closing" q={q.closing}>
          <p>
            {a.closing} The{" "}
            <Link href="/edition/" className="link">
              weekly edition
            </Link>{" "}
            has them with what opens next, and the same list goes out by email every Monday.
          </p>
          <Roles items={d.week.slice(0, 12)} note={(x) => (x.closes ? `Last day ${longDate(x.closes)}` : x.when)} />
        </Question>

        <Question id="visa" q={q.visa}>
          <p>{a.visa} The visa filter on the front page leaves them out.</p>
          <ul className="mt-3">
            {d.noSponsor.map((c) => (
              <li key={c.slug} className="border-t border-line py-2 text-[16px] leading-[1.5] first:border-t-0">
                <Link href={`/companies/${c.slug}/`} className="link font-semibold">
                  {c.name}
                </Link>
                , {c.city}
              </li>
            ))}
          </ul>
        </Question>

        <Question id="moving" q={q.moving}>
          <p>{a.moving} Each line below is what the company says, in its words.</p>
          <ul className="mt-3">
            {d.moving.map(({ c, said }) => (
              <li key={c.slug} className="border-t border-line py-2 text-[16px] leading-[1.5] first:border-t-0">
                <Link href={`/companies/${c.slug}/`} className="link font-semibold">
                  {c.name}
                </Link>
                , {c.city}: <span className="text-muted">{said[0]}</span>
              </li>
            ))}
          </ul>
        </Question>

        <Question id="languages" q={q.languages}>
          <p>{a.languages} The English-only filter on the front page leaves them out.</p>
          <ul className="mt-3">
            {d.languages.map(([l, n]) => (
              <li key={l} className="border-t border-line py-2 text-[16px] leading-[1.5] first:border-t-0">
                <span className="font-semibold">{l}</span>, {n} {n === 1 ? "role" : "roles"}, for example at {list(d.asking(l).slice(0, 6))}
                {d.asking(l).length > 6 ? ` and ${d.asking(l).length - 6} more` : ""}
              </li>
            ))}
          </ul>
        </Question>

        <Question id="thesis" q={q.thesis}>
          <p>{a.thesis} Most are in Germany, Sweden and the Netherlands. Filter the front page on Thesis to see them all.</p>
          <Companies rows={d.thesis} />
        </Question>

        <Question id="working-student" q={q["working-student"]}>
          <p>{a["working-student"]} They sit under Internship in the filters.</p>
          <Companies rows={d.studentJobs} />
        </Question>
      </div>
    </Section>
  );
}
