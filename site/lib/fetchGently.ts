// Fetching from job boards without hammering them: one request at a time per host, a gap between them,
// and a few tries on 429, 5xx and timeouts. Used by the nightly scripts only.
//
// Workday answers 429 to every request from Node's own fetch, whatever the headers, but serves the same request
// from curl. So Workday goes through curl (on GitHub's runners and on Windows it's there already).

import { execFile } from "node:child_process";

const UA = "internradar-discover (+https://internradar.eu)";
const TIMEOUT = 25_000;
export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// A night has a time limit. Once it's up, json() and workdayStatus() send nothing more and answer null, as a board
// that doesn't answer would. On 2 and 3 December 2026 reading the boards took over 90 minutes, and GitHub stopped
// the whole nightly run before it closed or opened anything.
let stopAt = Infinity;
/** From now on, at most this many minutes of requests. */
export const stopAfter = (minutes: number) => {
  stopAt = Date.now() + minutes * 60_000;
};
export const timeIsUp = () => Date.now() > stopAt;
export const timeLeft = () => stopAt - Date.now();

/** The last 429 Workday gave: when, and how many seconds it asked to wait, if it said so. */
export const limit: { at: number; retryAfter?: number } = { at: 0 };

const hostQueue = new Map<string, Promise<unknown>>();
function perHost<T>(url: string, job: () => Promise<T>): Promise<T> {
  const host = new URL(url).hostname;
  const prev = hostQueue.get(host) ?? Promise.resolve();
  const run = prev.then(job, job);
  // Workday rate-limits hard, so it gets a longer gap between requests
  const gap = host.endsWith("myworkdayjobs.com") ? 2000 : 500;
  hostQueue.set(host, run.then(() => sleep(gap), () => sleep(gap)));
  return run;
}

type Answer = { status: number; text: string; retryAfter?: number };

function withFetch(url: string, body?: unknown): Promise<Answer> {
  return fetch(url, {
    method: body ? "POST" : "GET",
    headers: { "User-Agent": UA, Accept: "application/json", ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(TIMEOUT),
  }).then(async (res) => ({ status: res.status, text: await res.text() }));
}

/** The same request through curl. The status code comes on the last line, with the Retry-After header if there is one. */
function withCurl(url: string, body?: unknown): Promise<Answer> {
  const args = ["-s", "-A", UA, "-H", "Accept: application/json", "--max-time", String(TIMEOUT / 1000), "-w", "\n%{http_code} %header{retry-after}"];
  if (body) args.push("-H", "Content-Type: application/json", "--data", JSON.stringify(body));
  args.push(url);
  return new Promise((resolve, reject) =>
    execFile("curl", args, { maxBuffer: 50 * 1024 * 1024 }, (err, stdout) => {
      if (err) return reject(err);
      const cut = stdout.lastIndexOf("\n");
      const [status, wait] = stdout.slice(cut + 1).split(" ");
      resolve({ status: Number(status), text: stdout.slice(0, cut), retryAfter: Number(wait) || undefined });
    }),
  );
}

/** Only the status of a Workday GET, through curl, with the same tries. null when there's no answer at all. */
export async function workdayStatus(url: string): Promise<number | null> {
  let last: number | null = null;
  for (let attempt = 0; attempt < 3 && !timeIsUp(); attempt++) {
    try {
      last = (await perHost(url, () => withCurl(url))).status || null;
      if (last && last !== 429 && last < 500) return last;
    } catch {
      last = null;
    }
    if (!timeIsUp()) await sleep(20_000 * (attempt + 1));
  }
  return last;
}

/** GET (or POST with a body) and parse JSON. null when the board says no, or keeps failing. */
export async function json<T>(url: string, body?: unknown, tries = 3): Promise<T | null> {
  const workday = new URL(url).hostname.endsWith("myworkdayjobs.com");
  let last = "no try";
  for (let attempt = 0; attempt < tries && !timeIsUp(); attempt++) {
    try {
      const res = await perHost(url, () => (workday ? withCurl(url, body) : withFetch(url, body)));
      if (res.status >= 200 && res.status < 300) return JSON.parse(res.text) as T;
      last = `status ${res.status}`;
      if (workday && res.status === 429) Object.assign(limit, { at: Date.now(), retryAfter: res.retryAfter });
      if (res.status !== 429 && res.status < 500 && res.status !== 0) break;
    } catch (err) {
      // timeout, network or a body that isn't JSON: try again
      last = err instanceof Error ? err.message : String(err);
    }
    if (attempt + 1 < tries && !timeIsUp()) await sleep((workday ? 20_000 : 4000) * (attempt + 1));
  }
  // Workday boards that stayed unread three nights in a row (9 to 11 December 2026) said nothing in the log
  if (workday) console.error(`${url}: no answer, last ${last}`);
  return null;
}
