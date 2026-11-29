import type { Item } from "./items.ts";

/** A short message for a group chat: the soonest deadlines first, then the newest roles without one, plain text,
 * one link at the end. Five lines, so it fits on one phone screen. */
export function groupChatText(heading: string, items: Item[], url: string, max = 5): string {
  const open = items.filter((x) => x.status === "open" || x.status === "rolling");
  const dated = open.filter((x) => x.daysLeft !== null && x.daysLeft >= 0).sort((a, b) => a.daysLeft! - b.daysLeft!);
  const rest = open.filter((x) => x.daysLeft === null || x.daysLeft < 0).sort((a, b) => b.added.localeCompare(a.added));
  const pick = [...dated, ...rest].slice(0, max);
  const lines = pick.map((x, i) => `${i + 1}. ${x.company}, ${x.city}: ${x.title} (${x.when})`);
  return [heading, "", ...lines, "", `The full list, with the hiring steps: ${url}`].join("\n");
}
