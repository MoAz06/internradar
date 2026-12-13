export type Status = "open" | "soon" | "closed" | "rolling";

export type RoleKind = "Internship" | "Graduate" | "Thesis";
export type Field = "Software" | "Data and AI" | "Quant" | "Hardware and embedded" | "Other tech";

export type Role = {
  title: string;
  /** Internship (incl. summer jobs, placements, working student), graduate role or programme, or thesis project. */
  kind: RoleKind;
  /** Rough field, for the filters on the site. "Other tech" is for broad or mixed programmes. */
  field: Field;
  status: Status;
  /** What the careers page says about applications, in a few words. */
  applications: string;
  /** When applications open, only if the page names it. YYYY-MM-DD, or YYYY-MM if it only names the month. */
  opens?: string;
  /** Last day to apply, only if the posting names it. YYYY-MM-DD. */
  closes?: string;
  start: string;
  duration?: string;
  eligibility: string;
  /** Short process line for the table. */
  process: string;
  reapply: string;
  source: string;
  checked: string; // YYYY-MM-DD
  /** Where the role is, when that is not the company entry's own city: another office in the same country. */
  city?: string;
  /** The role's country, when it differs from the entry's. Only set together with city. */
  country?: Company["country"];
  /** The language the posting is written in, when that isn't English. */
  language?: string;
  /** The posting says it doesn't sponsor visas, or that you need the right to work there already. */
  workRights?: boolean;
  /** Put on the list straight from the job board by the nightly run; `reviewed` says when a person kept it.
   * Such a role leaves start, eligibility, process and reapply empty: the company page has the process. */
  auto?: boolean;
  /** For a role with `auto`: the day its morning issue was closed without it ticked (YYYY-MM-DD). A person saw then
   * that the posting is real and plainly a tech role for students or graduates; the empty fields stay empty. */
  reviewed?: string;
};

export type CandidateReport = {
  role: string;
  applied: string; // "November 2026"
  timeline: string[];
  outcome: string;
  notes?: string;
  /** Weeks from applying to the final answer, as picked in the form. */
  weeks?: "under 1" | "1-2" | "3-4" | "5-8" | "more than 8" | "still waiting";
  /** The online test in a few words: platform, length, what kind. Never the questions. */
  test?: string;
  /** Day the report was added to the list. */
  added?: string;
};

export type Company = {
  slug: string;
  name: string;
  country: "NL" | "GB" | "DE" | "CH" | "IE" | "FR" | "SE" | "DK" | "FI" | "NO" | "ES" | "PT" | "PL" | "AT" | "BE" | "IT";
  city: string;
  careersUrl: string;
  roles: Role[];
  /** Process steps as the company describes them. */
  process: string[];
  reapply: string;
  pay: string[];
  reports: CandidateReport[];
  sources: { url: string; checked: string }[];
  /** Anything else worth knowing, from the same sources. */
  notes?: string[];
};

export type RadarItem = {
  opens: string;
  sortKey: string; // YYYY-MM for ordering
  company: string;
  slug: string;
  role: string;
  expect: string;
  kind: "soon" | "window";
};

export type Country = {
  code: Company["country"];
  name: string;
  /** Anchor on the home page and in the README, e.g. "netherlands". */
  slug: string;
  flag: string;
};
