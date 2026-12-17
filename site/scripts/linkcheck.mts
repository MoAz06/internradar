// Checks every role's posting link and writes .linkcheck.json, which the site build reads.
// A posting only counts as gone on a clear answer: a 404 or 410, the job board's own API
// saying the job is not there, or the posting's page saying so where the job used to be. Blocked pages (403), timeouts and server errors count as unknown.
//
// Many careers sites answer 200 for a posting that is gone: they send you to the job search, or show
// their own page without the job. Those count as "suspect": the site doesn't mark them, but the issue
// lists them to open by hand. Two signs:
// - the posting link ends on a job search or a "not available" page;
// - on a host whose live postings name the role in the page title, a posting whose title doesn't.
// Some sites do mark them: the page keeps the link but says the job is filled or expired where the job used to be
// (SuccessFactors sites such as jobs.esa.int and vacancy.klm.com, Teamtailor, Achmea). Those count as gone,
// see lib/closedPosting.ts.
//
// Also writes .linkcheck.md with the gone and suspect postings, for the GitHub issue. Run: npm run linkcheck
// With links as arguments it checks only those, prints what it found and writes nothing.

import { writeFileSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { companies } from "../data/companies.ts";
import { stopAfter, timeIsUp, workdayStatus } from "../lib/fetchGently.ts";
import { closedNote } from "../lib/closedPosting.ts";
import { boardOf } from "../lib/boards.ts";

const site = join(dirname(fileURLToPath(import.meta.url)), "..");
const UA = "internradar-linkcheck (+https://internradar.eu)";
const TIMEOUT = 20_000;

type Result = { state: "ok" | "gone" | "unknown" | "suspect"; why: string; title?: string };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// one request at a time per host, with a short gap, so job boards do not rate-limit us
const hostQueue = new Map<string, Promise<unknown>>();
function perHost<T>(url: string, job: () => Promise<T>): Promise<T> {
  const host = new URL(url).hostname;
  const prev = hostQueue.get(host) ?? Promise.resolve();
  const run = prev.then(job, job);
  hostQueue.set(host, run.then(() => sleep(400), () => sleep(400)));
  return run;
}

async function get(url: string, accept = "text/html,application/json;q=0.9,*/*;q=0.8"): Promise<Response | null> {
  let last: Response | null = null;
  for (let attempt = 0; attempt < 3 && !timeIsUp(); attempt++) {
    try {
      last = await perHost(url, () =>
        fetch(url, {
          headers: { "User-Agent": UA, Accept: accept, "Accept-Language": "en" },
          redirect: "follow",
          signal: AbortSignal.timeout(TIMEOUT),
        }),
      );
      if (last.status !== 429 && last.status < 500) return last;
    } catch {
      last = null;
    }
    if (!timeIsUp()) await sleep(5000 * (attempt + 1));
  }
  return last;
}

const hostOf = (url: string) => {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
};

/** The Greenhouse boards in the sources of the companies whose roles link to this host. */
function greenhouseBoardsOf(host: string): string[] {
  const out = new Set<string>();
  for (const c of companies) {
    const urls = [...c.roles.map((r) => r.source), ...c.sources.map((s) => s.url)];
    if (!urls.some((x) => hostOf(x) === host)) continue;
    for (const x of urls) {
      const b = boardOf(x);
      if (b?.ats === "greenhouse") out.add(b.board);
    }
  }
  return [...out];
}

function byStatus(res: Response | null, what: string): Result {
  if (!res) return { state: "unknown", why: "no answer" };
  if (res.status === 404 || res.status === 410) return { state: "gone", why: `${what} ${res.status}` };
  if (res.ok) return { state: "ok", why: String(res.status) };
  return { state: "unknown", why: String(res.status) };
}

async function check(url: string): Promise<Result> {
  const u = new URL(url);

  // Workday: the page is a JavaScript app that always loads, so ask its JSON endpoint
  const wd = u.hostname.match(/^([^.]+)\.wd\d+\.myworkdayjobs\.com$/);
  if (wd) {
    // Workday turns Node's fetch away with 429, so this one goes through curl
    const path = u.pathname.replace(/^\/[a-z]{2}-[A-Z]{2}\//, "/");
    const status = await workdayStatus(`${u.origin}/wday/cxs/${wd[1]}${path}`);
    if (status === null) return { state: "unknown", why: "no answer" };
    if (status === 404 || status === 410) return { state: "gone", why: `Workday ${status}` };
    return status >= 200 && status < 300 ? { state: "ok", why: String(status) } : { state: "unknown", why: String(status) };
  }

  // Greenhouse: job board API by board and job id
  let gh: [string, string] | null = null;
  const m1 = (u.hostname.endsWith("greenhouse.io") && u.pathname.match(/^\/([^/]+)\/jobs\/(\d+)/)) || null;
  if (m1) gh = [m1[1], m1[2]];
  if (u.hostname.endsWith("greenhouse.io") && u.searchParams.get("for") && u.searchParams.get("token")) {
    gh = [u.searchParams.get("for")!, u.searchParams.get("token")!];
  }
  if (gh) {
    const res = await get(`https://boards-api.greenhouse.io/v1/boards/${gh[0]}/jobs/${gh[1]}`, "application/json");
    return byStatus(res, "Greenhouse");
  }

  // SmartRecruiters: the posting API says 404, or active false, once a job is taken down
  const sr = u.hostname === "jobs.smartrecruiters.com" && u.pathname.match(/^\/([^/]+)\/(\d+)/);
  if (sr) {
    const res = await get(`https://api.smartrecruiters.com/v1/companies/${sr[1]}/postings/${sr[2]}`, "application/json");
    if (res?.ok) {
      const job = (await res.json().catch(() => null)) as { active?: boolean } | null;
      return job?.active === false ? { state: "gone", why: "SmartRecruiters inactive" } : { state: "ok", why: "200" };
    }
    return byStatus(res, "SmartRecruiters");
  }

  // a Greenhouse job on the company's own site (?gh_jid=): ask the board named after the site and the boards in the
  // company's sources. Optiver has two, and its Amsterdam graduate roles are on optiverus, not optiver, so asking
  // only the first called a live posting gone. It is gone only when every board that exists says so.
  const ghj = u.searchParams.get("gh_jid");
  if (ghj && /^\d+$/.test(ghj)) {
    let gone: Result | null = null;
    for (const board of new Set([u.hostname.replace(/^www\./, "").split(".")[0], ...greenhouseBoardsOf(u.hostname)])) {
      const exists = await get(`https://boards-api.greenhouse.io/v1/boards/${board}`, "application/json");
      if (!exists?.ok) continue;
      const r = byStatus(await get(`https://boards-api.greenhouse.io/v1/boards/${board}/jobs/${ghj}`, "application/json"), "Greenhouse");
      if (r.state !== "gone") return r;
      gone = r;
    }
    if (gone) return gone;
  }

  // Lever
  const lvHost = u.hostname === "jobs.lever.co" ? "api.lever.co" : u.hostname === "jobs.eu.lever.co" ? "api.eu.lever.co" : "";
  const lv = lvHost && u.pathname.match(/^\/([^/]+)\/([0-9a-f-]{36})/);
  if (lv) return byStatus(await get(`https://${lvHost}/v0/postings/${lv[1]}/${lv[2]}`, "application/json"), "Lever");

  // Ashby: the board API lists every live job
  const ab = u.hostname === "jobs.ashbyhq.com" && u.pathname.match(/^\/([^/]+)\/([0-9a-f-]{36})/);
  if (ab) {
    const res = await get(`https://api.ashbyhq.com/posting-api/job-board/${ab[1]}`, "application/json");
    if (!res?.ok) return { state: "unknown", why: res ? String(res.status) : "no answer" };
    const board = (await res.json()) as { jobs?: { id: string }[] };
    return board.jobs?.some((j) => j.id === ab[2]) ? { state: "ok", why: "on board" } : { state: "gone", why: "not on the Ashby board" };
  }

  return page(url, await get(url));
}

/** A path that is a job search or a list, not one posting. */
const listing = /\/(jobs?|careers?|open-positions|positions|vacancies|vacatures|search|search-results|results|job-search|jobsearch|stellenangebote|offres?|en|nl|de)\/?$/i;
/** A path that says the posting is gone. */
const goneUrl = /(not[-_]?available|not[-_]?found|no[-_]?longer|expired|job[-_]?closed|position[-_]?closed)/i;

/** An ordinary page: its status, where it ended up, and its title for the check across the host. */
async function page(url: string, res: Response | null): Promise<Result> {
  const r = byStatus(res, "page");
  if (r.state !== "ok" || !res) return r;
  const final = new URL(res.url || url);
  const from = new URL(url);
  const html = await res.text().catch(() => "");
  const note = closedNote(html, final.href);
  if (note) return { state: "gone", why: note };
  if (goneUrl.test(final.pathname) && !goneUrl.test(from.pathname)) return { state: "suspect", why: `sent to ${final.pathname}` };
  if (final.href !== from.href && (final.pathname === "/" || listing.test(final.pathname)) && final.pathname !== from.pathname)
    return { state: "suspect", why: `sent to ${final.pathname}` };
  const title = [/<title[^>]*>([^<]*)/i, /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']*)/i, /<h1[^>]*>([\s\S]{0,300}?)<\/h1>/i]
    .map((re) => html.match(re)?.[1] ?? "")
    .join(" ")
    .replace(/<[^>]+>/g, " ");
  return { ...r, title };
}

/** Words that tell one role from another; "intern" or "2027" tell nothing. */
const plain = new Set(["intern", "interns", "internship", "internships", "graduate", "graduates", "program", "programme", "student", "students", "with", "and", "the", "for", "from", "summer", "start", "2026", "2027", "2028", "full", "time"]);
const words = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 4 && !plain.has(w));

/** Whether a page title names the role: half its telling words or more. */
function names(pageTitle: string, roleTitles: string[]): boolean {
  const have = new Set(words(pageTitle));
  return roleTitles.some((t) => {
    const want = words(t);
    return want.length === 0 || want.filter((w) => have.has(w)).length * 2 >= want.length;
  });
}

// one check per URL, a few at a time
const roles = companies.flatMap((c) => c.roles.filter((r) => r.status !== "closed").map((r) => ({ c, r })));
const only = process.argv.slice(2);
const urls = only.length ? [...new Set(only)] : [...new Set(roles.map((x) => x.r.source))];
const results = new Map<string, Result>();
// LINKCHECK_MINUTES caps the checking (the nightly role run sets it, so a slow night still leaves time for the steps
// after it); links not reached by then count as unknown. Every other night the checking starts halfway down the list,
// so the links left over one night come early the next.
const minutes = Number(process.env.LINKCHECK_MINUTES) || 0;
if (minutes) stopAfter(minutes);
const queue = [...urls];
if (Math.floor(Date.now() / 86_400_000) % 2) queue.push(...queue.splice(0, Math.floor(queue.length / 2)));
let next = 0;
await Promise.all(
  Array.from({ length: 6 }, async () => {
    while (next < queue.length) {
      const url = queue[next++];
      if (timeIsUp()) {
        results.set(url, { state: "unknown", why: "not checked, out of time" });
        continue;
      }
      results.set(url, await check(url).catch(() => ({ state: "unknown", why: "error" }) as Result));
    }
  }),
);

// The title check, per host: only where nearly every live posting names its role in the title can a
// posting that doesn't be a sign. Pages for a whole programme (no job number in the link) are left out.
const titlesFor = (url: string) => roles.filter((x) => x.r.source === url).map((x) => x.r.title);
const byHost = new Map<string, string[]>();
for (const url of urls) {
  const r = results.get(url)!;
  if (r.state !== "ok" || r.title === undefined || !/\d{4,}/.test(new URL(url).pathname + new URL(url).search) || !titlesFor(url).length) continue;
  const h = new URL(url).hostname;
  byHost.set(h, [...(byHost.get(h) ?? []), url]);
}
for (const [, list] of byHost) {
  const named = list.filter((u) => names(results.get(u)!.title!, titlesFor(u)));
  if (list.length < 3 || named.length < list.length * 0.8) continue;
  for (const u of list) if (!named.includes(u)) results.set(u, { state: "suspect", why: "page title doesn't name the role" });
}

if (only.length) {
  for (const u of urls) console.log(`${results.get(u)!.state.padEnd(8)} ${results.get(u)!.why}  ${u}`);
  process.exit(0);
}

const checkedAt = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Amsterdam" }).format(new Date());
const gone = urls.filter((u) => results.get(u)!.state === "gone").map((u) => ({ url: u, why: results.get(u)!.why }));
const suspect = urls.filter((u) => results.get(u)!.state === "suspect").map((u) => ({ url: u, why: results.get(u)!.why }));
const unknown = urls.filter((u) => results.get(u)!.state === "unknown");
writeFileSync(join(site, ".linkcheck.json"), JSON.stringify({ checkedAt, gone, suspect, unknown }, null, 1));

const md = join(site, ".linkcheck.md");
rmSync(md, { force: true });
if (gone.length || suspect.length) {
  const list = (found: { url: string; why: string }[]) =>
    found.flatMap((g) => roles.filter((x) => x.r.source === g.url).map(({ c, r }) => `- [ ] **${c.name}**, ${r.title} (${g.why}): ${g.url}`));
  const lines = [
    `The nightly check ran on ${checkedAt}.`,
    "",
    "For each one: open the link. If the role is really gone, set its status to closed in site/data and run npm run gen. If it moved, fix the link.",
    "",
  ];
  if (gone.length) lines.push("### Gone", "", 'The site shows these as "Posting gone" until the data says otherwise.', "", ...list(gone), "");
  if (suspect.length)
    lines.push("### Check by hand", "", "These load, but look gone: the link ends on a job search, or the page doesn't name the role. The site doesn't mark them.", "", ...list(suspect), "");
  lines.push("This issue is updated every night and closes itself once nothing is gone or suspect.");
  writeFileSync(md, lines.join("\n") + "\n");
}

const late = unknown.filter((u) => results.get(u)!.why === "not checked, out of time").length;
console.log(`${urls.length} links: ${urls.length - gone.length - suspect.length - unknown.length} ok, ${gone.length} gone, ${suspect.length} suspect, ${unknown.length} unknown${late ? ` (${late} not checked, out of time after ${minutes} minutes)` : ""}`);
// which job boards the unknowns that were checked are on, so a slow night shows which one stopped answering
const unknownHosts = new Map<string, number>();
for (const u of unknown) {
  if (results.get(u)!.why === "not checked, out of time") continue;
  const h = new URL(u).hostname;
  unknownHosts.set(h, (unknownHosts.get(h) ?? 0) + 1);
}
console.log(`Unknown by host: ${[...unknownHosts].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([h, n]) => `${h} ${n}`).join(", ") || "none"}`);
for (const g of gone) console.log(`gone     ${g.why}  ${g.url}`);
for (const g of suspect) console.log(`suspect  ${g.why}  ${g.url}`);
