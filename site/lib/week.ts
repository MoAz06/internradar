// The week in one image (app/week): what is new this week, else what closes in the next seven days, else what is open.

import { companyOf } from "./companyNames.ts";
import type { Item } from "./items.ts";

const days = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
const isOpen = (x: Item) => x.status === "open" || x.status === "rolling";
export const ROWS = 6;

export type WeekRow = { x: Item; tag: "closes" | "new" | "open" };

/** The week in one image: the head, up to six roles, and how many are open. */
export function weekOf(roles: Item[], now: string) {
  const open = roles.filter(isOpen);
  const closing = open.filter((x) => x.closes && days(now, x.closes) >= 0 && days(now, x.closes) <= 7).sort((a, b) => a.closes!.localeCompare(b.closes!));
  const fresh = open.filter((x) => x.fresh && !closing.includes(x)).sort((a, b) => b.added.localeCompare(a.added));
  const news = open.filter((x) => x.fresh).length;
  const head = news
    ? `${news} new tech ${news === 1 ? "role" : "roles"} this week`
    : closing.length
      ? `${closing.length} tech ${closing.length === 1 ? "role closes" : "roles close"} this week`
      : `${open.length} tech ${open.length === 1 ? "role" : "roles"} open now`;
  // what the head is about first, one per company so one company with ten postings doesn't fill the image, then a
  // second per company; two rows stay free for what closes; open ones only when nothing closes and nothing is new
  const free = Math.min(closing.length, 2);
  const lists: [Item[], number][] = fresh.length ? [[fresh, ROWS - free], [closing, ROWS], [fresh, ROWS]] : [[closing.length ? closing : open, ROWS]];
  const picked: Item[] = [];
  const per = new Map<string, number>();
  for (const [list, max] of lists)
    for (const cap of [1, 2])
      for (const x of list) {
        if (picked.length >= max || picked.includes(x) || (per.get(companyOf(x.company)) ?? 0) >= cap) continue;
        picked.push(x);
        per.set(companyOf(x.company), (per.get(companyOf(x.company)) ?? 0) + 1);
      }
  const tag = (x: Item): WeekRow["tag"] => (closing.includes(x) ? "closes" : fresh.includes(x) ? "new" : "open");
  // the new ones, then the closing ones by deadline
  const rows: WeekRow[] = picked.map((x) => ({ x, tag: tag(x) })).sort((a, b) => (a.tag === "closes" ? 1 : 0) - (b.tag === "closes" ? 1 : 0) || (a.x.closes ?? "").localeCompare(b.x.closes ?? ""));
  return { head, rows, open: open.length, news, closing: closing.length };
}
