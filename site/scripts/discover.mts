// Looks for internships and graduate roles that are not on the list yet, on the job boards the companies
// on internradar already use (Greenhouse, Lever, Ashby, SmartRecruiters, Workday). It only reads their
// public job APIs and writes a report. It never changes the data: every new role still gets checked by hand
// on its own posting before it goes in.
//
// Writes .discover.json (read by scripts/role-drafts.mts) and .discover.md. Run: npm run discover
// --only nxp,thales reads only the boards of companies whose slug starts with, or whose name is, one of those
// words, and writes .discover-only.json instead (auto-roles --found reads it). The full report stays as it was.
// A role that was looked at and is not for the list goes in data/skip.ts, so it doesn't come back.
// DISCOVER_PART=2/4 reads only that part of the boards and writes .discover-part.json; --merge <folder> puts the
// parts in that folder together into the full report, as one reading would have written it.

import { existsSync, readFileSync, readdirSync, writeFileSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { companies, countries } from "../data/companies.ts";
import { skip } from "../data/skip.ts";
import { boardKey, boardOf, early, inEurope, jobId, lastNightFirst, normTitle, techTitle, type Board, type BoardCompany, type Found } from "../lib/boards.ts";
import { isPart, readBoard, workdayPlaces, workdayRequests, type Listed } from "../lib/readBoard.ts";
import { limit, sleep, stopAfter, timeIsUp, timeLeft } from "../lib/fetchGently.ts";
import { patientLane } from "../lib/patientLane.ts";
import { titlePlace } from "../lib/places.ts";

const site = join(dirname(fileURLToPath(import.meta.url)), "..");
/** At most this many per board in the report; a big board gets a link to the rest. */
const PER_BOARD = 12;
const args = process.argv.slice(2);
const only = args.includes("--only") ? (args[args.indexOf("--only") + 1] ?? "").toLowerCase().split(",").map((w) => w.trim()).filter(Boolean) : [];
if (args.includes("--only") && !only.length) throw new Error("--only needs company words, like --only nxp,thales");
const picked = (c: { slug: string; name: string }) => only.some((w) => c.slug.startsWith(w) || c.name.toLowerCase() === w);
const mergeDir = args.includes("--merge") ? (args[args.indexOf("--merge") + 1] ?? "") : "";
if (args.includes("--merge") && !mergeDir) throw new Error("--merge needs the folder with the parts");
const partSpec = /^(\d+)\/(\d+)$/.exec(process.env.DISCOVER_PART ?? "");
const [partNo, parts] = partSpec ? [Number(partSpec[1]), Number(partSpec[2])] : [0, 1];
if (partNo >= parts) throw new Error(`DISCOVER_PART ${process.env.DISCOVER_PART}: no such part`);

// ---------- run ----------

const boards = new Map<string, { board: Board; names: Set<string>; entries: Map<string, BoardCompany>; known: Map<string, Set<string>>; titles: Set<string> }>();
for (const c of companies) {
  for (const url of [c.careersUrl, ...c.roles.map((r) => r.source), ...c.sources.map((s) => s.url)]) {
    const b = boardOf(url);
    if (!b) continue;
    const k = boardKey(b);
    if (!boards.has(k)) boards.set(k, { board: b, names: new Set(), entries: new Map(), known: new Map(), titles: new Set() });
    const e = boards.get(k)!;
    e.names.add(c.name);
    e.entries.set(c.slug, { slug: c.slug, name: c.name, city: c.city });
    for (const r of c.roles) {
      if (boardKey(boardOf(r.source) ?? b) !== k) continue;
      const id = jobId(r.source);
      // which posting links on the list belong to this job id, for the posting dates below
      if (id) e.known.set(id, (e.known.get(id) ?? new Set()).add(r.source));
      e.titles.add(normTitle(r.title));
    }
  }
}

if (only.length) {
  for (const [k, e] of boards) if (![...e.entries.values()].some(picked)) boards.delete(k);
  if (!boards.size) throw new Error(`No board belongs to ${only.join(", ")}`);
}

const skipIds = new Set(skip.map((s) => jobId(s.url) ?? s.url));
const found: Found[] = [];
const failed: string[] = [];
/** Of the failed ones, the boards that stopped answering halfway. What they did give is in the report. */
const partly: string[] = [];
/** "3 Locations" postings whose places were read from the posting itself. */
let placesRead = 0;
/** "3 Locations" postings whose places couldn't be read tonight. They wait for a next night. */
let placesUnread = 0;
/** Posting link on the list to the day its job board says it was first published. Kept by scripts/opened.mts. */
const postedOn: Record<string, string> = {};
/** Posting links on the list that their job board still lists tonight, closed ones too. close-role.mts --reopen
 * opens a role again that was closed because its posting was gone, when the board lists it once more. */
const listed = new Set<string>();
// A slow night still has to leave time for the steps after this one, so after DISCOVER_MINUTES (50) no more boards
// are read. The boards left over go in .discover.json, and the next night reads them first: DISCOVER_LAST is the last
// night's .discover.json, which the nightly deploy takes from its last reading. Workday's 429s cost about two minutes
// a board, so a night gets through only part of the Workday boards, and just starting halfway down the list every
// other night left the same ten boards out on 4 to 7 December 2026. Without that file the list still turns halfway.
const minutes = Number(process.env.DISCOVER_MINUTES) || 50;
stopAfter(minutes);
/** Boards not read tonight because the time was up. */
const unread: string[] = [];
/** Seconds per board, for the slowest ones in the log. */
const took = new Map<string, number>();
/** Boards the last night didn't read: out of time, or no answer on both tries. */
const notReadLast: string[] = [];
const last = process.env.DISCOVER_LAST;
if (last && existsSync(last) && !mergeDir) {
  // a reading that can't be used costs only the order, not the night
  try {
    const d = JSON.parse(readFileSync(last, "utf8")) as { unread?: string[]; failed?: string[] };
    notReadLast.push(...(d.unread ?? []), ...(d.failed ?? []));
    console.log(`Read first tonight: ${notReadLast.length} boards the last night didn't read`);
  } catch (err) {
    console.error(`The last night's reading (${last}): ${err instanceof Error ? err.message : err}`);
  }
}
const turned = [...boards.entries()];
if (Math.floor(Date.now() / 86_400_000) % 2) turned.push(...turned.splice(0, Math.floor(turned.length / 2)));
const all = lastNightFirst(turned, notReadLast);
// The nightly deploy reads the boards in parts at once, each part on a runner of its own (DISCOVER_PART). Workday
// rate-limits per address: with the Europe filter one runner still asked only 60 to 92 times a night before every
// request got a 429, and 25 to 28 boards went unread each night from 19 to 21 December 2026. A part takes every
// n-th Workday board and every n-th other board, in tonight's order, so what the last night missed still goes first.
const mine = <T,>(list: T[]) => list.filter((_, j) => j % parts === partNo);
const workday = ([, e]: (typeof all)[number]) => e.board.ats === "workday";
const assigned = mergeDir ? [] : [...mine(all.filter(workday)), ...mine(all.filter((b) => !workday(b)))];
// Workday answers 429 when several of its boards are read at once, so those go one by one in a lane of their own
const rest = assigned.filter((b) => !workday(b));
const lanes = [0, 1, 2, 3].map((i) => rest.filter((_, j) => j % 4 === i));
/** Postings already taken per board, so a board that's read again doesn't bring them in twice. */
const taken = new Map<string, Set<string>>();
/** One board's postings: new ones into found, known ones into the posting dates and the still-listed set. */
async function take(key: string, e: (typeof all)[number][1], jobs: Listed[]) {
  const seen = taken.get(key) ?? new Set<string>();
  taken.set(key, seen);
  for (const j of jobs) {
    if (!j.title || !j.url) continue;
    const id = jobId(j.url) ?? j.url;
    if (seen.has(id)) continue;
    seen.add(id);
    if (e.known.has(id)) {
      for (const src of e.known.get(id)!) {
        listed.add(src);
        if (j.posted) postedOn[src] = j.posted;
      }
      continue;
    }
    if (skipIds.has(id) || skipIds.has(j.url)) continue;
    if (e.titles.has(normTitle(j.title))) continue;
    if (!early.test(j.title)) continue;
    // Workday lists some postings as "3 Locations"; the posting itself names them
    let location = j.location;
    if (e.board.ats === "workday" && /^\d+ locations?$/i.test(location)) {
      location = (await workdayPlaces(e.board, j.ref)) ?? location;
      if (location !== j.location) placesRead++;
    }
    // places that couldn't be read wait for a next night: without them the posting lands on the company's only
    // entry (41 NVIDIA roles in China, Taiwan and the US became Zurich drafts that way)
    if (/^\d+ locations?$/i.test(location)) {
      placesUnread++;
      continue;
    }
    // "In-Office" or "Remote" says nothing about the city; the title often does: "… Intern (2027) - London, UK"
    if (/^(in-office|remote|hybrid|on-?site)$/i.test(location.trim())) location = titlePlace(j.title) || location;
    if (location && !inEurope(location)) continue;
    found.push({
      board: key,
      spec: e.board,
      companies: [...e.entries.values()],
      company: [...e.names].join(" / "),
      title: j.title.trim(),
      url: j.url,
      location: location || "not given",
      ref: j.ref,
      posted: j.posted,
      tech: techTitle(j.title),
    });
  }
}

const readOne = async (key: string, board: Board) => {
  const start = Date.now();
  const jobs = await readBoard(board).catch((err) => {
    console.error(`${key}: ${err instanceof Error ? err.message : err}`);
    return null;
  });
  took.set(key, (took.get(key) ?? 0) + (Date.now() - start) / 1000);
  return jobs;
};

/** The Workday boards, one by one. After a 429 the lane is quiet for a while; see lib/patientLane.ts. */
async function readWorkday() {
  const left = await patientLane(assigned.filter(workday), {
    ask: async ([key, e]) => {
      const start = Date.now();
      const jobs = await readOne(key, e.board);
      const how = { limited: limit.at >= start, retryAfter: limit.retryAfter };
      if (!jobs) return { got: "nothing", ...how };
      const got = isPart(jobs) ? "part" : "all";
      await take(key, e, jobs);
      return { got, ...how };
    },
    sleep,
    timeLeft,
    log: (text) => console.log(`${new Date().toISOString().slice(11, 19)} Workday: ${text}`),
  });
  partly.push(...left.part.map(([k]) => k));
  failed.push(...[...left.part, ...left.nothing].map(([k]) => k));
  unread.push(...left.unread.map(([k]) => k));
}

/** All other boards, four at a time, and one more try for the ones that didn't answer. */
async function readRest() {
  const again: (typeof all)[number][] = [];
  await Promise.all(
    lanes.map(async (list) => {
      for (let i = 0; i < list.length; i++) {
        const [key, e] = list[i];
        if (timeIsUp()) {
          unread.push(key);
          continue;
        }
        const jobs = await readOne(key, e.board);
        // a board the time limit cut off halfway counts as not read, not as failed
        if (jobs) await take(key, e, jobs);
        else if (timeIsUp()) unread.push(key);
        else again.push([key, e]);
      }
    }),
  );
  // a board that didn't answer gets one more try at the end, after a minute: one bad moment shouldn't cost a night
  if (again.length && !timeIsUp()) await sleep(60_000);
  for (let i = 0; i < again.length; i++) {
    const [key, e] = again[i];
    if (timeIsUp()) {
      unread.push(key);
      continue;
    }
    const jobs = await readOne(key, e.board);
    if (jobs) await take(key, e, jobs);
    else if (timeIsUp()) unread.push(key);
    else failed.push(key);
  }
}
await Promise.all([readWorkday(), readRest()]);
/** What one part read, in .discover-part.json; --merge adds the parts up. */
type Part = {
  part: string;
  assigned: string[];
  failed: string[];
  partly: string[];
  unread: string[];
  found: Found[];
  postedOn: Record<string, string>;
  listed: string[];
  placesRead: number;
  placesUnread: number;
  workdayRequests: number;
  took: [string, number][];
};
let workdayAsked = workdayRequests;
if (mergeDir) {
  const files = (readdirSync(mergeDir, { recursive: true }) as string[]).filter((f) => f.endsWith(".discover-part.json"));
  // no part at all: no report, so the inbox reads the boards itself, as it does when the deploy leaves no reading
  if (!files.length) throw new Error(`No .discover-part.json in ${mergeDir}`);
  const inAPart = new Set<string>();
  for (const f of files) {
    const p = JSON.parse(readFileSync(join(mergeDir, f), "utf8")) as Part;
    found.push(...p.found);
    failed.push(...p.failed);
    partly.push(...p.partly);
    unread.push(...p.unread);
    Object.assign(postedOn, p.postedOn);
    for (const u of p.listed) listed.add(u);
    placesRead += p.placesRead;
    placesUnread += p.placesUnread;
    workdayAsked += p.workdayRequests;
    for (const [k, s] of p.took) took.set(k, s);
    for (const k of p.assigned) inAPart.add(k);
    console.log(`Part ${p.part}: ${p.assigned.length} boards, ${p.found.length} new, ${p.unread.length} not read, ${p.failed.length} failed (${p.partly.length} read partly), ${p.workdayRequests} Workday list requests`);
  }
  // a part whose job didn't finish leaves its boards out; they count as not read, so the next night reads them first
  const missing = [...boards.keys()].filter((k) => !inAPart.has(k));
  unread.push(...missing);
  console.log(`Put together ${files.length} parts${missing.length ? `; ${missing.length} boards were in no part and count as not read` : ""}`);
}
// which boards take longest, so a slow night shows where the time went
const slowest = [...took].sort((a, b) => b[1] - a[1]).slice(0, 5);
console.log(`Slowest boards: ${slowest.map(([k, s]) => `${k} ${(s / 60).toFixed(1)} min`).join(", ")}`);
// how much was asked of Workday, whose 429s are what cuts a night short
console.log(`Workday: ${workdayAsked} list requests, ${placesRead} postings placed`);
if (partly.length) console.log(`Read partly, counted as failed: ${partly.join(", ")}`);
const outOfTime = unread.length ? `, ${unread.length} not read, out of time after ${minutes} minutes: ${unread.join(", ")}` : "";
if (partSpec && !mergeDir && !only.length) {
  const part: Part = {
    part: `${partNo}/${parts}`,
    assigned: assigned.map(([k]) => k),
    failed,
    partly,
    unread,
    found,
    postedOn,
    listed: [...listed].sort(),
    placesRead,
    placesUnread,
    workdayRequests,
    took: [...took],
  };
  writeFileSync(join(site, ".discover-part.json"), JSON.stringify(part, null, 1));
  console.log(`Part ${part.part}: ${assigned.length} of ${boards.size} boards, ${found.length} new (${found.filter((f) => f.tech).length} tech), ${failed.length} failed${failed.length ? ": " + failed.join(", ") : ""}, places read for ${placesRead} "N Locations" postings, ${placesUnread} left for a next night${outOfTime}`);
  console.log("Wrote .discover-part.json; --merge puts the parts together.");
  process.exit(0);
}

found.sort((a, b) => a.company.localeCompare(b.company) || a.title.localeCompare(b.title));
const checkedAt = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Amsterdam" }).format(new Date());
if (only.length) {
  writeFileSync(join(site, ".discover-only.json"), JSON.stringify({ checkedAt, boards: boards.size, failed, found }, null, 1));
  console.log(`${boards.size} boards (${[...boards.keys()].join(", ")}), ${found.length} new (${found.filter((f) => f.tech).length} tech), ${failed.length} failed${failed.length ? ": " + failed.join(", ") : ""}, places read for ${placesRead} "N Locations" postings, ${placesUnread} left for a next night${outOfTime}`);
  console.log("Wrote .discover-only.json; the full report is untouched. Next: auto-roles --plan --found .discover-only.json");
  process.exit(0);
}
// unread goes first the next night, see DISCOVER_LAST above
writeFileSync(join(site, ".discover.json"), JSON.stringify({ checkedAt, boards: boards.size, failed, unread, found }, null, 1));
writeFileSync(join(site, ".opened.json"), JSON.stringify(postedOn, null, 1));
writeFileSync(join(site, ".listed.json"), JSON.stringify([...listed].sort(), null, 1));

const md = join(site, ".discover.md");
rmSync(md, { force: true });
const techFound = found.filter((f) => f.tech);
const other = found.filter((f) => !f.tech);
if (found.length) {
  const lines = [
    `The nightly check on ${checkedAt} read ${boards.size} job boards of companies on the list and found ${found.length} early-career roles in Europe that are not on it.`,
    "",
    `## Tech roles (${techFound.length})`,
    "",
  ];
  const byBoard = new Map<string, Found[]>();
  for (const f of techFound) byBoard.set(f.board, [...(byBoard.get(f.board) ?? []), f]);
  for (const [, list] of [...byBoard].sort((a, b) => a[1][0].company.localeCompare(b[1][0].company))) {
    lines.push("", `**${list[0].company}** (${list.length})`, "");
    for (const f of list.slice(0, PER_BOARD)) lines.push(`- [${f.title}](${f.url}), ${f.location}`);
    if (list.length > PER_BOARD) lines.push(`- and ${list.length - PER_BOARD} more`);
  }
  if (other.length) lines.push("", `${other.length} more early-career roles have titles that don't look like tech. They don't get a draft.`);
  if (failed.length) lines.push("", `Could not read: ${failed.join(", ")}.`);
  if (unread.length) lines.push("", `Not read tonight, out of time after ${minutes} minutes: ${unread.join(", ")}.`);
  writeFileSync(md, lines.join("\n") + "\n");
}

console.log(`${boards.size} boards, ${found.length} new (${techFound.length} tech), ${failed.length} failed${failed.length ? ": " + failed.join(", ") : ""}, places read for ${placesRead} "N Locations" postings, ${placesUnread} left for a next night${outOfTime}`);
