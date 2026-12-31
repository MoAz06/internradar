// The Monday email, one edition per country plus one for all of Europe.
//
// Each edition answers three questions in this order: what is new this week, what closes this week, and what opens
// soon. Few roles name a deadline and new ones come in every day, so the subject says how many are new and where, and
// the first line the deadlines, so the inbox alone already tells the reader what is going on. Built from the same data as the site, so every
// line links to the role's own page with its process and re-apply rule.

import type { Company } from "../data/types.ts";
import { countries } from "../data/companies.ts";
import { mailNotes } from "../data/mailNotes.ts";
import { buildItems } from "./buildItems.ts";
import { companyOf } from "./companyNames.ts";
import { isoWeek } from "./edition.ts";
import { cleanTitle, roleHref, shortProcess, type Item } from "./items.ts";

export { cleanTitle, shortProcess };
import { today } from "./live.ts";

const site = "https://internradar.eu";

export type Edition = {
  /** "NL", "GB", ... or "EU" for all of Europe. */
  code: Company["country"] | "EU";
  name: string;
  /** The Buttondown tag readers pick at sign-up. */
  tag: string;
};

export const editions: Edition[] = [
  { code: "EU", name: "Europe", tag: "All of Europe" },
  ...countries.map((c) => ({ code: c.code, name: c.name, tag: c.name })),
];

/** Roles of one company that go in one line: the same deadline when they close, or just the same company. */
export type Group = {
  company: string;
  slug: string;
  cities: string[];
  roles: { title: string; href: string }[];
  daysLeft: number | null;
  closes?: string;
  when: string;
  opens?: string;
  /** How they hire, the same line as on the site. */
  process: string;
  /** The re-apply label on the site, or "" when it doesn't count for every role in the line. */
  reapplyTag: string;
  /** Role pages in the line: one role in five cities is five. */
  pages: number;
};

export type MailEdition = {
  edition: Edition;
  /** "nl-2026-w48", so a second run in the same week can tell it was made already. */
  key: string;
  week: number;
  subject: string;
  preheader: string;
  /** The line written by hand for the top of this week's mail (data/mailNotes.ts), or "". */
  note: string;
  /** Every open role that is new this week, also the ones that close this week. */
  freshCount: number;
  closing: Group[];
  closingMore: number;
  fresh: Group[];
  freshMore: number;
  coming: Group[];
  html: string;
};

const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const shortMonths = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "today", "tomorrow", "Friday", "next Monday" or "on 4 Dec", for a deadline seen from the day the mail goes out. */
export function dayWord(daysLeft: number, closes: string): string {
  if (daysLeft <= 0) return "today";
  if (daysLeft === 1) return "tomorrow";
  const day = weekdays[new Date(`${closes}T12:00:00Z`).getUTCDay()];
  if (daysLeft <= 6) return day;
  if (daysLeft <= 13) return `next ${day}`;
  const [, m, d] = closes.split("-").map(Number);
  return `on ${d} ${shortMonths[m - 1]}`;
}

/** "2027-01-04" -> "4 January", "2027-01" -> "in January" */
function openWord(opens: string): string {
  const [, m, d] = opens.split("-").map(Number);
  return d ? `${d} ${months[m - 1]}` : `in ${months[m - 1]}`;
}

const and = (xs: string[]) => (xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);
const href = (x: Item) => `${site}${roleHref(x.key)}`;

/** The title as the mail shows it: on top of cleanTitle, the job boards' other gender tags ("(f/m/div.)", "(H/F)",
 * "(She/He/They)") and a "Stage 2027 -" or "#Discover I" in front. Only in the mail; the site keeps the posting's
 * own title. When too little is left, it stays as cleanTitle has it. */
export function mailTitle(title: string, city: string, company: string): string {
  const t = title
    .replace(/\s*\((?:[mfwdx]\s*\/\s*){1,3}div\.?\)/gi, "")
    .replace(/\s*\((?:(?:h|f|nb)\s*\/\s*){1,2}(?:h|f|nb)\)/gi, "")
    .replace(/\s*\((?:she|he|they)(?:\s*\/\s*(?:she|he|they)){1,2}\)/gi, "")
    .replace(/^stage(?:\s+20\d\d)?\s*[-–—:]\s*/i, "")
    .replace(/^#\w+\s+[I|]\s+/, "");
  const short = cleanTitle(t, city, company);
  return short.length >= 8 ? short : cleanTitle(title, city, company);
}

/** One line per company (and per deadline, for roles that close), in the order the items come. */
function group(items: Item[], byDeadline: boolean): Group[] {
  const out = new Map<string, Group>();
  for (const x of items) {
    // by name, so Google Amsterdam and Google London are one line, and Google (Munich) goes in it too
    const name = companyOf(x.company);
    const k = byDeadline ? `${name}|${x.closes ?? ""}` : name;
    const title = mailTitle(x.title, x.city, x.company);
    const g = out.get(k);
    if (g) {
      // the label only stays when it counts for every role in the line
      if (x.reapplyTag !== g.reapplyTag) g.reapplyTag = "";
      // the same role in another city is one link
      if (!g.roles.some((r) => r.title === title)) g.roles.push({ title, href: href(x) });
      if (!g.cities.includes(x.city)) g.cities.push(x.city);
      g.pages++;
      continue;
    }
    out.set(k, {
      company: name,
      slug: x.slug,
      cities: [x.city],
      roles: [{ title, href: href(x) }],
      daysLeft: x.daysLeft,
      closes: x.closes,
      when: x.when,
      opens: x.opens,
      process: x.how ? shortProcess(x.how) : "",
      reapplyTag: x.reapplyTag,
      pages: 1,
    });
  }
  return [...out.values()];
}

/** The deadline the subject or the first line names: the first deadline of the company with the most role pages closing this week,
 * so a programme in five cities comes before one role in one town. The sooner one when they're as big. */
export function leadOf(closing: Group[]): Group | undefined {
  const pages = new Map<string, number>();
  for (const g of closing) pages.set(g.company, (pages.get(g.company) ?? 0) + g.pages);
  // the lines are in deadline order, so a company's first line is its first deadline
  return closing.reduce<Group | undefined>((best, g) => (!best || pages.get(g.company)! > pages.get(best.company)! ? g : best), undefined);
}

const where = (g: Group) => (g.cities.length <= 2 ? and(g.cities) : `${g.cities.length} cities`);

// ---------- the words ----------

/** How many roles are new and the companies with the most of them, "79 new tech roles this week: Bosch, Airbus and SAP".
 * With nothing new: the biggest deadline and how many other companies close this week, "Google closes Sunday, and 6
 * more companies this week". */
export function subjectOf(freshCount: number, fresh: Group[], lead: Group | undefined, companies: number, coming: Group[]): string {
  if (fresh.length) {
    const head = `${freshCount} new tech ${freshCount === 1 ? "role" : "roles"} this week`;
    // as many names as fit, three at most
    for (let n = Math.min(3, fresh.length); n > 0; n--) {
      const s = `${head}: ${and(fresh.slice(0, n).map((g) => g.company))}`;
      if (s.length <= 90) return s;
    }
    return head;
  }
  if (lead) {
    const first = `${lead.company} closes ${dayWord(lead.daysLeft!, lead.closes!)}`;
    const more = companies - 1;
    const long = `${first}, and ${more} more ${more === 1 ? "company" : "companies"} this week`;
    return more > 0 && long.length <= 90 ? long : first;
  }
  const c = coming.find((g) => g.opens);
  return c ? `${c.company} opens ${openWord(c.opens!)}` : `${coming[0].company}: ${coming[0].when}`;
}

export function preheaderOf(fresh: Group[], lead: Group | undefined, closing: Group[], coming: Group[]): string {
  const parts: string[] = [];
  if (lead) {
    // two companies by deadline: the lead's and the first other one, or the next two when the subject has the lead's
    const others: Group[] = [];
    for (const g of closing) if (g.company !== lead.company && !others.some((o) => o.company === g.company)) others.push(g);
    const two = fresh.length ? [lead, ...others.slice(0, 1)].sort((a, b) => a.daysLeft! - b.daysLeft!) : others;
    const [p, q] = two.map((g) => ({ name: g.company, day: dayWord(g.daysLeft!, g.closes!) }));
    if (p && q) parts.push(p.day === q.day ? `${p.name} and ${q.name} close ${p.day}.` : `${p.name} closes ${p.day}, ${q.name} ${q.day}.`);
    else if (p) parts.push(`${p.name} closes ${p.day}.`);
  }
  // with nothing closing the subject names the companies, so the first line names the roles
  if (fresh.length && !lead) {
    const roles = fresh.flatMap((g) => g.roles.map((r) => `${r.title} at ${g.company}`));
    parts.push(`${roles[0]}${roles.length > 1 ? `, and ${roles.length - 1} more` : ""}.`);
  }
  const c = coming.find((g) => g.opens);
  // without anything closing or new, the subject already names the first opening
  if (c && (lead || fresh.length)) parts.push(`${c.company} opens ${openWord(c.opens!)}.`);
  // one company closes and nothing else happens: the role, not "Nothing closes this week"
  if (!parts.length && lead) parts.push(`${lead.roles[0].title}, ${where(lead)}.`);
  if (!parts.length) parts.push(coming.slice(1).map((g) => `${g.company}: ${g.when.replace(/\.$/, "")}.`).join(" ") || "Nothing closes this week.");
  return parts.join(" ");
}

// ---------- the HTML ----------
// Email clients want tables and inline styles. Light paper and ink from the site; Georgia where the web fonts don't load.

const ink = "#1f2421";
const muted = "#4b5048";
const dim = "#5d6258";
const paper = "#f5f0e6";
const line = "#d9d1c1";
const link = "#0f5a46";
const closed = "#a3171f";
const soon = "#a3421a";
const signal = "#2b6a2b";
const serif = "Georgia,'Times New Roman',serif";
const display = "'Libre Baskerville',Georgia,'Times New Roman',serif";
const sans = "-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** Links to the site get ?ref=mail, so GoatCounter shows the visits that came from the mail. Not the unsubscribe link. */
export const fromMail = (url: string) => (url.startsWith(`${site}/`) ? `${url}${url.includes("?") ? "&" : "?"}ref=mail` : url);
const a = (url: string, text: string, style = "") => `<a href="${esc(fromMail(url))}" style="color:${link};${style}">${esc(text)}</a>`;

function label(text: string, color: string, top: boolean): string {
  const rule = top ? `border-top:1px solid ${line};padding-top:14px;margin-top:22px;` : "margin-top:18px;";
  return `<div style="${rule}font-family:${sans};font-size:11px;font-weight:700;letter-spacing:1.5px;color:${color};">${text}</div>`;
}

/** Two titles, or one when there are more; the rest is one link to the company page, so a company with ten roles stays one short line. */
function roleLinks(g: Group): string {
  const n = g.roles.length > 2 ? 1 : g.roles.length;
  const shown = g.roles.slice(0, n).map((r) => a(r.href, r.title, "font-weight:bold;text-decoration:none;")).join(`<span style="color:${dim};"> · </span>`);
  const rest = g.roles.length - n;
  return rest > 0 ? `${shown}<span style="color:${dim};"> and </span>${a(`${site}/companies/${g.slug}/`, `${rest} more`)}` : shown;
}

/** The line under a role, as on the site: a strict re-apply rule first, then how they hire. */
function howLine(g: Group): string {
  const tag = g.reapplyTag ? `<b style="color:${soon};">Re-apply: ${esc(g.reapplyTag)}.</b>` : "";
  const process = g.process ? esc(g.process.endsWith(".") ? g.process : `${g.process}.`) : "";
  return [tag, process].filter(Boolean).join(" ");
}

function closingRow(g: Group): string {
  const day = dayWord(g.daysLeft!, g.closes!);
  const color = g.daysLeft! <= 2 ? closed : soon;
  const head = `<b style="color:${color};">Closes ${day}.</b>`;
  return `<div style="margin-top:12px;">
<div style="font-family:${serif};font-size:16px;line-height:1.4;color:${ink};">${roleLinks(g)} <span style="color:${muted};">· ${esc(g.company)}, ${esc(where(g))}</span></div>
<div style="font-family:${serif};font-size:14px;line-height:1.5;color:${muted};margin-top:2px;">${[head, howLine(g)].filter(Boolean).join(" ")}</div>
</div>`;
}

/** A new role is title, company and city; how they hire is on the role page. A re-apply rule stays. */
function freshRow(g: Group): string {
  const tag = g.reapplyTag ? `<b style="color:${soon};">Re-apply: ${esc(g.reapplyTag)}.</b>` : "";
  return `<div style="margin-top:10px;">
<div style="font-family:${serif};font-size:15px;line-height:1.5;color:${ink};">${roleLinks(g)} <span style="color:${muted};">· ${esc(g.company)}, ${esc(where(g))}</span></div>
${tag ? `<div style="font-family:${serif};font-size:14px;line-height:1.5;color:${muted};margin-top:2px;">${tag}</div>
` : ""}</div>`;
}

function comingRow(g: Group): string {
  const when = g.when.endsWith(".") ? g.when : `${g.when}.`;
  return `<div style="margin-top:8px;font-family:${serif};font-size:15px;line-height:1.5;color:${ink};"><b>${esc(g.company)}</b> ${a(g.roles[0].href, g.roles[0].title, "text-decoration:none;")}<span style="color:${muted};">. ${esc(when)}</span></div>`;
}

function render(m: Omit<MailEdition, "html">, perCountry: boolean): string {
  const e = m.edition;
  const all = e.code === "EU" ? `${site}/` : `${site}/?country=${countries.find((c) => c.code === e.code)!.slug}`;
  const button = e.code === "EU" ? "Every role on internradar" : `Every role in ${e.name === "Netherlands" || e.name === "United Kingdom" ? `the ${e.name}` : e.name}`;
  const parts: string[] = [];
  if (m.fresh.length) {
    parts.push(label("NEW THIS WEEK", signal, false), ...m.fresh.map(freshRow));
    if (m.freshMore) parts.push(`<div style="margin-top:10px;font-family:${serif};font-size:14px;color:${dim};">And new roles at ${m.freshMore} more ${m.freshMore === 1 ? "company" : "companies"}, ${a(`${all}${all.includes("?") ? "&" : "?"}status=new`, "all on the site")}.</div>`);
  }
  if (m.closing.length) {
    parts.push(label("CLOSES THIS WEEK", closed, parts.length > 0), ...m.closing.map(closingRow));
    if (m.closingMore) parts.push(`<div style="margin-top:10px;font-family:${serif};font-size:14px;color:${dim};">And ${m.closingMore} more this week, ${a(all, "all on the site")}.</div>`);
  }
  if (m.coming.length) parts.push(label("OPENS SOON", dim, parts.length > 0), ...m.coming.map(comingRow));

  // Buttondown's naked template sends this body as it is, so the unsubscribe link has to be in it ({{ unsubscribe_url }})
  return `<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(m.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${paper};">
<tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;background:${paper};">
<tr><td style="padding:0 8px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-bottom:2px solid ${ink};">
<tr><td style="padding-bottom:6px;font-family:${display};font-size:22px;font-weight:bold;color:${ink};">internradar</td>
<td align="right" style="padding-bottom:6px;font-family:${sans};font-size:12px;color:${dim};">${esc(e.name)} · week ${m.week}</td></tr>
</table>
${m.note ? `<div style="margin-top:16px;font-family:${serif};font-size:16px;line-height:1.5;color:${ink};">${esc(m.note)}</div>\n` : ""}${parts.join("\n")}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:24px;">
<tr><td align="center" bgcolor="${ink}" style="background:${ink};padding:13px 12px;">
<a href="${esc(fromMail(all))}" style="font-family:${sans};font-size:15px;font-weight:bold;color:${paper};text-decoration:none;display:block;">${esc(button)}</a>
</td></tr>
</table>
<div style="margin-top:18px;font-family:${serif};font-size:13px;font-style:italic;line-height:1.55;color:${dim};">Applied to one of these? ${a(`${site}/share/`, "Tell the next person how it went")}, without your name.${perCountry ? ` Want other countries? ${a(`${site}/alerts/`, "Pick another edition")}.` : ""}</div>
<div style="margin-top:14px;font-family:${sans};font-size:12px;color:${dim};">${a("{{ unsubscribe_url }}", "Unsubscribe", `color:${dim};`)}</div>
</td></tr>
</table>
</td></tr>
</table>`;
}

/** The editions for the week of `now`, one per edition that has something to say. */
/** `perCountry` off: only the edition for all of Europe. */
export function mailEditions(now = today(), perCountry = true, notes: Record<string, string> = mailNotes): MailEdition[] {
  const items = buildItems(now);
  const { year, week, monday } = isoWeek(now);
  // a line written by hand goes only in the week it was written for, so it never goes out twice
  const note = (notes[monday] ?? "").replace(/\s+/g, " ").trim();
  const out: MailEdition[] = [];
  for (const e of perCountry ? editions : editions.filter((x) => x.code === "EU")) {
    const mine = e.code === "EU" ? items : items.filter((x) => x.country === e.code);
    const open = mine.filter((x) => x.status === "open" || x.status === "rolling");
    const cap = e.code === "EU" ? 6 : 5;

    const closingItems = open.filter((x) => x.daysLeft !== null && x.daysLeft <= 7);
    const closingAll = group(
      closingItems.sort((p, q) => p.daysLeft! - q.daysLeft! || p.company.localeCompare(q.company)),
      true,
    );
    const closingIds = new Set(closingItems.map((x) => x.id));
    const freshAll = group(
      open.filter((x) => x.fresh && !closingIds.has(x.id)),
      false,
    ).sort((p, q) => q.roles.length - p.roles.length || p.company.localeCompare(q.company));
    // an opening day that has passed without the role going up says nothing about when it opens
    const comingAll = group(
      mine.filter((x) => x.status === "soon" && !(x.opens && x.opens.length === 10 && x.opens < now)).sort((p, q) => (p.opens ?? "9999").localeCompare(q.opens ?? "9999") || p.company.localeCompare(q.company)),
      false,
    );

    const lead = leadOf(closingAll);
    const closing = closingAll.slice(0, cap);
    // the line the subject names is always in the mail, in place of the last one (it closes as late or later)
    if (lead && !closing.includes(lead)) closing[cap - 1] = lead;
    const fresh = freshAll.slice(0, cap + 2);
    const freshCount = open.filter((x) => x.fresh).length;
    // openings with a date first; the vaguer ones only when there is little else
    const dated = comingAll.filter((g) => g.opens);
    const coming = (dated.length >= 2 ? dated : [...dated, ...comingAll.filter((g) => !g.opens)]).slice(0, 4);
    if (!closing.length && !fresh.length && !coming.length) continue;

    const m = {
      edition: e,
      key: `${e.code.toLowerCase()}-${year}-w${week}`,
      week,
      subject: subjectOf(freshCount, fresh, lead, new Set(closingAll.map((g) => g.company)).size, coming),
      preheader: preheaderOf(fresh, lead, closing, coming),
      note,
      freshCount,
      closing,
      closingMore: closingAll.filter((g) => !closing.includes(g)).reduce((n, g) => n + g.roles.length, 0),
      fresh,
      freshMore: freshAll.length - fresh.length,
      coming,
    };
    out.push({ ...m, html: render(m, perCountry) });
  }
  return out;
}
