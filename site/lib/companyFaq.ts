import type { Company } from "../data/types.ts";
import { companyNoSponsor, relocationLines } from "./eligibility.ts";
import { longDate } from "./format.ts";
import type { Item } from "./items.ts";
import { firstSeen, seasonBefore, seasonOf } from "./seasons.ts";
import { testsOf, toolWords } from "./tests.ts";

export type Pair = { id: string; q: string; a: string };

const list = (names: string[]) => (names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);

/** The questions a student types about one company, each answered in a sentence from the company's own data.
 * A question only appears when the data answers it: nothing is guessed, and "not stated" stays off the list.
 * `mine` is the company's items from buildItems. */
export function companyFaq(c: Company, mine: Item[], now: string): Pair[] {
  const out: Pair[] = [];
  const open = mine.filter((x) => x.status === "open" || x.status === "rolling");
  const soon = mine.filter((x) => x.status === "soon");
  const lines = [...(c.pay ?? []), ...(c.notes ?? [])];

  // what is open now
  if (open.length) {
    const titles = [...new Set(open.map((x) => x.title))];
    const cities = [...new Set(open.map((x) => x.city))];
    const next = open
      .map((x) => x.closes)
      .filter((d): d is string => !!d && d >= now)
      .sort()[0];
    out.push({
      id: "open",
      q: `Which roles are open at ${c.name} right now?`,
      a: `${open.length} ${open.length === 1 ? "role is" : "roles are"} open at ${c.name}${cities.length > 1 ? ` in ${list(cities.slice(0, 4))}` : ` in ${cities[0]}`}: ${list(titles.slice(0, 3))}${
        titles.length > 3 ? ` and ${titles.length - 3} more` : ""
      }.${next ? ` The next deadline is ${longDate(next)}.` : ""}`,
    });
  } else if (soon.length) {
    out.push({
      id: "open",
      q: `Which roles are open at ${c.name} right now?`,
      a: `None right now. ${soon.length} ${soon.length === 1 ? "role opens" : "roles open"} soon: ${list([...new Set(soon.map((x) => `${x.title} (${x.when})`))].slice(0, 3))}.`,
    });
  }

  // how they hire
  const steps = c.process.filter((l) => l && !/^not stated/i.test(l));
  if (steps.length) out.push({ id: "process", q: `How does ${c.name} hire interns and graduates?`, a: steps.slice(0, 2).join(" ") });

  // the test tool
  const tools = testsOf([...c.process, ...c.roles.map((r) => r.process ?? "")]);
  if (tools.length) out.push({ id: "test", q: `Which online test does ${c.name} use?`, a: `${c.name} names ${list(tools.map(toolWords))} in its hiring steps.` });

  // applying again
  if (c.reapply && !/^not stated/i.test(c.reapply)) out.push({ id: "reapply", q: `Can you apply again at ${c.name} after a rejection?`, a: c.reapply });

  // visas and the right to work
  const rights = open.filter((x) => x.workRights).length;
  if (companyNoSponsor(lines, "Internship") || companyNoSponsor(lines, "Graduate")) {
    out.push({
      id: "visa",
      q: `Does ${c.name} sponsor visas for interns and graduates?`,
      a: `${c.name} says on its own pages that it doesn't sponsor visas for its early careers roles, so you need the right to work there already.`,
    });
  } else if (open.length && rights === open.length) {
    out.push({ id: "visa", q: `Does ${c.name} sponsor visas for interns and graduates?`, a: `Every open role at ${c.name} asks on the posting for the right to work there already.` });
  } else if (rights) {
    out.push({
      id: "visa",
      q: `Does ${c.name} sponsor visas for interns and graduates?`,
      a: `${rights} of the ${open.length} open roles at ${c.name} ask on the posting for the right to work there already; the others don't say.`,
    });
  }

  // pay: an internship's when there is one, and the question is about the role in the answer
  const paid = open.filter((x) => x.pay).sort((a, b) => (b.pay!.month ?? 0) - (a.pay!.month ?? 0));
  if (paid.length) {
    const best = paid.find((x) => x.kind === "Internship") ?? paid[0];
    const who = { Internship: "interns", Graduate: "graduates", Thesis: "thesis students" }[best.kind];
    out.push({
      id: "pay",
      q: `What does ${c.name} pay its ${who}?`,
      a: `${c.name} states ${best.pay!.label.replace(/\.?$/, "")} for its ${best.title}${paid.length > 1 ? `, and names pay for ${paid.length} open roles in all` : ""}.`,
    });
  }

  // moving and housing
  const moving = [...new Set([...relocationLines(lines, "Internship"), ...relocationLines(lines, "Graduate")])];
  if (moving.length) out.push({ id: "moving", q: `Does ${c.name} help with relocation or housing?`, a: moving[0] });

  // when applications open
  const seen = firstSeen(c);
  const season = seasonOf(now);
  const here = seen.get(season);
  const last = seen.get(seasonBefore(season));
  if (here || last) {
    const when = (f: { day: string; from: string }) => (f.from === "board" ? `went up on the job board on ${longDate(f.day)}` : `was first seen open on ${longDate(f.day)}`);
    out.push({
      id: "opens",
      q: `When does ${c.name} open applications?`,
      a: [here ? `This season ${c.name}'s first role ${when(here)}.` : "", last ? `Last season it ${when(last)}.` : ""].filter(Boolean).join(" "),
    });
  }

  return out.slice(0, 7);
}
