import Icon from "@/components/Icon";
import type { Item } from "@/lib/items";
import { toolTag } from "@/lib/tests";

/** One line under a title: a strict re-apply rule first in Vermilion mono, then the test tools, then how they hire. */
export function HowLine({
  x,
  className = "",
  full = false,
}: {
  x: Pick<Item, "how" | "reapplyTag" | "reapplyRule"> & { tests?: string[] };
  className?: string;
  full?: boolean;
}) {
  const tag = toolTag(x.tests ?? []);
  if (!x.how && !x.reapplyTag && !tag) return null;
  return (
    <span className={`block ${full ? "" : "truncate"} font-sans text-muted ${className}`}>
      {x.reapplyTag && (
        <span className="mono text-[11px] font-medium tracking-[0.03em] text-soon uppercase" title={x.reapplyRule}>
          Re-apply: {x.reapplyTag}
        </span>
      )}
      {x.reapplyTag && (tag || x.how) && <span className="text-dim"> · </span>}
      {tag && <span className="font-medium text-ink">{tag}</span>}
      {tag && x.how && <span className="text-dim"> · </span>}
      {x.how}
    </span>
  );
}

/** Sharp editorial count/expand indicator ("4 CITIES ▾" or bare chevron). Uses scoped Tailwind group names
 * so nested mobile <details> rows never flip sub-row chevrons upside down. */
export function CountChip({
  text,
  open = false,
  scope,
}: {
  text: string;
  open?: boolean;
  scope?: "outer" | "inner";
}) {
  const groupRotate =
    scope === "outer"
      ? "group-open/outer:rotate-180"
      : scope === "inner"
        ? "group-open/inner:rotate-180"
        : "";
  const arrow = (
    <Icon
      name="chevron"
      className={`h-3.5 w-3.5 transition-transform ${groupRotate} ${open ? "rotate-180" : ""}`}
    />
  );
  if (!text) return <span className="ml-1 inline-flex align-[-1px] text-dim">{arrow}</span>;
  return (
    <span className="mono ml-1.5 inline-flex items-center gap-0.5 align-[1px] text-[10.5px] font-medium tracking-[0.05em] whitespace-nowrap uppercase text-accent">
      {text}
      {arrow}
    </span>
  );
}
