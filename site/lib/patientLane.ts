// Reads boards one by one and goes quiet when the job board says "too many requests". Used for the Workday boards in
// the nightly discover run.
//
// On 22 December 2026 one of the four runners got a 429 on its very first request and then knocked every 20 to 60
// seconds for 45 minutes without getting anywhere. So after a 429 the lane asks nothing at all for a while, longer each
// time, and the board goes to the back of the line. It keeps going until every board is read or the time is up.

/** How a board answered. `limited`: it said 429, so waiting helps. Otherwise it's an error that waiting won't fix. */
export type Asked = { got: "all" | "part" | "nothing"; limited: boolean; retryAfter?: number };

const MINUTE = 60_000;
/** The quiet after the first 429, the second in a row, and so on; the last one repeats. */
export const QUIET = [1, 2, 4].map((m) => m * MINUTE);

export async function patientLane<T>(
  list: T[],
  o: {
    ask: (item: T) => Promise<Asked>;
    sleep: (ms: number) => Promise<unknown>;
    /** Milliseconds until the night's time is up. */
    timeLeft: () => number;
    log?: (line: string) => void;
  },
): Promise<{ part: T[]; nothing: T[]; unread: T[] }> {
  const line = [...list];
  const asked = new Map<T, { times: number; part: boolean }>();
  const gaveUp: T[] = [];
  let inARow = 0;
  while (line.length && o.timeLeft() > 0) {
    const item = line.shift()!;
    const a = await o.ask(item);
    const before = asked.get(item);
    if (a.got === "all") {
      asked.delete(item);
      inARow = 0;
      if (line.length) await o.sleep(5_000);
      continue;
    }
    // nothing, because the time was up while asking: not this board's fault, so it isn't counted as asked
    if (a.got === "nothing" && !a.limited && o.timeLeft() <= 0) {
      line.unshift(item);
      break;
    }
    const times = (before?.times ?? 0) + 1;
    asked.set(item, { times, part: !!before?.part || a.got === "part" });
    if (!a.limited) {
      // a board that moved or is broken gets one more try, and never holds up the others
      if (times < 2) line.push(item);
      else gaveUp.push(item);
      if (line.length) await o.sleep(5_000);
      continue;
    }
    line.push(item);
    // part of a board came through, so the address wasn't shut out all along
    inARow = a.got === "part" ? 1 : inARow + 1;
    const quiet = Math.max(QUIET[Math.min(inARow, QUIET.length) - 1], (a.retryAfter ?? 0) * 1000);
    if (quiet >= o.timeLeft()) break;
    o.log?.(`Quiet for ${(quiet / MINUTE).toFixed(1)} min after a 429 (${inARow} in a row${a.retryAfter ? `, Retry-After ${a.retryAfter} s` : ""}), ${line.length} boards to go`);
    await o.sleep(quiet);
  }
  const left = [...gaveUp, ...line];
  return {
    part: left.filter((x) => asked.get(x)?.part),
    nothing: left.filter((x) => asked.has(x) && !asked.get(x)!.part),
    unread: left.filter((x) => !asked.has(x)),
  };
}
