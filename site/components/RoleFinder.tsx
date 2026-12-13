"use client";

import Link from "@/components/Link";
import { usePathname } from "next/navigation";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { countryHref, fields, fold, kinds, postedAgo, postedWords, reportUrl, roleHref, shortWhen, type Item } from "@/lib/items";
import { citiesOf, closesGroup, closesShort, FIRST_PAGE, payOf, payParts, toRows, type Row, type StartView } from "@/lib/rows";
import { eventsFor, toIcs } from "@/lib/ics";
import { shortDate } from "@/lib/format";
import NewTab from "@/components/NewTab";
import AddToCalendar from "@/components/AddToCalendar";
import CountryLink from "@/components/CountryLink";
import { readSaved, visitSince, writeSaved } from "@/lib/mine";
import FilterSheet, { FILTERS_EVENT } from "@/components/FilterSheet";
import Icon from "@/components/Icon";
import ShareButton from "@/components/ShareButton";
import { CountChip, HowLine } from "@/components/RoleBits";
import { toast } from "@/lib/toast";
import { levels, type Level } from "@/lib/eligibility";
import { query, searchable } from "@/lib/search";
import { fits, PROFILE_EVENT, profileWords, readProfile, type Profile } from "@/lib/profile";
import { shareUrl } from "@/lib/share";
import { testTools, toolSlug, toolWords } from "@/lib/tests";

/** `open`: the roles open there now, for the country chips before the full list has loaded. */
type CountryOption = { code: string; name: string; slug: string; count: number; open?: number };
type StatusFilter = "open" | "soon" | "new" | "all";
type Sort = "deadline" | "pay" | "new";
type Filters = {
  q: string;
  status: StatusFilter;
  kind: string;
  field: string;
  /** country codes; none means every country */
  countries: string[];
  saved: boolean;
  level: Level | "";
  /** hide roles that need work rights already or don't sponsor */
  visa: boolean;
  /** hide roles that ask for a language besides English */
  english: boolean;
  /** hide roles that need a security clearance */
  noClearance: boolean;
  /** only roles whose company names help with moving or housing */
  relocation: boolean;
  /** an online test tool the company names ("HackerRank"), "none" for roles whose company names none, "" for all */
  test: string;
  sort: Sort;
  /** only roles that fit the profile from /profile/ */
  fit: boolean;
};

const start: Filters = { q: "", status: "open", kind: "", field: "", countries: [], saved: false, level: "", visa: false, english: false, noClearance: false, relocation: false, test: "", sort: "deadline", fit: false };
const PER_KEY = "internradar:per-page";
const PER_PAGE = [25, 50, 75, 100];
/** The query parameters the list writes itself. Any other one stays in the URL, like ?ref= from a mail. */
const OWN = ["q", "status", "type", "field", "country", "level", "visa", "english", "clearance", "relocation", "test", "sort", "saved", "all", "page", "per"];

/** Country codes in the order of the menu, each once, so the same choice always gives the same link. */
const inOrder = (codes: string[], options: CountryOption[]) => options.map((k) => k.code).filter((c) => codes.includes(c));

/** Each country's time zones. The browser's own zone puts the visitor's country first among the chips. It is read
 * in the browser and goes nowhere. */
const zoneCountry: Record<string, string> = {
  "Europe/Amsterdam": "NL",
  "Europe/London": "GB",
  "Europe/Belfast": "GB",
  "Europe/Berlin": "DE",
  "Europe/Busingen": "DE",
  "Europe/Paris": "FR",
  "Europe/Zurich": "CH",
  "Europe/Warsaw": "PL",
  "Europe/Rome": "IT",
  "Europe/Stockholm": "SE",
  "Europe/Dublin": "IE",
  "Europe/Madrid": "ES",
  "Atlantic/Canary": "ES",
  "Europe/Brussels": "BE",
  "Europe/Lisbon": "PT",
  "Atlantic/Madeira": "PT",
  "Atlantic/Azores": "PT",
  "Europe/Vienna": "AT",
  "Europe/Helsinki": "FI",
  "Europe/Oslo": "NO",
  "Europe/Copenhagen": "DK",
};
/** Country chips on wider screens before "More countries". Phones swipe through all of them. */
const CHIPS_WIDE = 4;
/** On phones the home page asks for application stories after this many rows. */
const SHARE_AFTER = 6;

/** Custom dropdown menu for toolbar controls (Type & Sort) with full keyboard navigation. */
function ToolbarMenu({
  id,
  label,
  value,
  options,
  onChange,
  className = "",
}: {
  id: string;
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);

  const selectedIndex = Math.max(0, options.findIndex((o) => o.value === value));

  const openMenu = (idx = selectedIndex) => {
    setActive(idx);
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    const raf = requestAnimationFrame(() => {
      list.current?.querySelectorAll<HTMLButtonElement>("button")[active]?.focus();
    });
    const onDown = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, active]);

  const onTriggerKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const next = e.key === "ArrowDown" ? (selectedIndex + 1) % options.length : (selectedIndex - 1 + options.length) % options.length;
      openMenu(next);
    }
  };

  const onListKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => (i + 1) % options.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (i - 1 + options.length) % options.length);
    } else if (e.key === "Home") {
      e.preventDefault();
      setActive(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setActive(options.length - 1);
    } else if (e.key === "Tab") {
      setOpen(false);
    }
  };

  const current = options.find((o) => o.value === value)?.label ?? options[0]?.label ?? "";

  return (
    <div ref={box} className={`relative flex min-w-0 items-stretch ${className}`}>
      <button
        ref={trigger}
        id={id}
        type="button"
        aria-label={`${label}: ${current}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={onTriggerKeyDown}
        className="mono flex h-11 w-full min-w-0 items-center justify-between gap-1.5 bg-surface px-2.5 text-[12px] font-medium tracking-[0.02em] whitespace-nowrap uppercase text-ink transition-colors hover:bg-raised sm:px-3 cursor-pointer"
      >
        <span className="truncate">{current}</span>
        <span aria-hidden="true" className="shrink-0 text-[12px] text-muted">
          {open ? "▴" : "▾"}
        </span>
      </button>
      {open && (
        <ul
          ref={list}
          role="listbox"
          aria-label={label}
          onKeyDown={onListKeyDown}
          className="absolute top-full left-0 z-40 mt-1 min-w-full rounded-[2px] border border-ink bg-surface py-1 shadow-xl"
        >
          {options.map((o, idx) => {
            const on = o.value === value;
            return (
              <li key={o.value} role="option" aria-selected={on}>
                <button
                  type="button"
                  tabIndex={idx === active ? 0 : -1}
                  onClick={() => {
                    onChange(o.value);
                    setOpen(false);
                    trigger.current?.focus();
                  }}
                  className={`mono block min-h-11 w-full px-3 py-2 text-left text-[12px] tracking-[0.03em] whitespace-nowrap uppercase cursor-pointer ${
                    on ? "bg-ink font-semibold text-bg" : "text-ink hover:bg-raised"
                  }`}
                >
                  {o.label}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Select({
  id,
  label,
  value,
  onChange,
  className = "",
  children,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`h-11 bg-surface px-3 text-[13.5px] font-medium text-ink focus:outline-none cursor-pointer ${className}`}
      >
        {children}
      </select>
    </>
  );
}

/** Page numbers to show: the first, the last, and the ones next to the current page. */
function pageList(cur: number, pages: number): (number | "gap")[] {
  const keep = new Set([1, pages, cur - 1, cur, cur + 1].filter((n) => n >= 1 && n <= pages));
  const out: (number | "gap")[] = [];
  let last = 0;
  for (const n of [...keep].sort((a, b) => a - b)) {
    if (n - last === 2) out.push(n - 1);
    else if (n - last > 2) out.push("gap");
    out.push(n);
    last = n;
  }
  return out;
}

/** The process line in a role's details. A role straight from the job board points to the company page; once the
 * morning check kept it, the line says what that check looked at, and that the steps are still empty. */
function Process({ x }: { x: Item }) {
  if (x.auto || !x.process)
    return (
      <>
        {x.reviewed ? (
          <>Added from {x.company}&apos;s job board and checked that it&apos;s a tech role; hiring steps not filled in yet.</>
        ) : (
          <>Added from {x.company}&apos;s job board, not checked by hand yet.</>
        )}{" "}
        <Link href={`/companies/${x.slug}/`} className="link">
          How {x.company} hires
        </Link>
      </>
    );
  return <>{/^not stated/i.test(x.process) ? "The posting doesn't describe the process." : x.process}</>;
}

/** The pay cell when the company names no figure: a quiet dash, read out in words, so the companies that do name
 * one stand out in the column. */
const notStated = (
  <>
    <span aria-hidden="true" className="text-dim">
      —
    </span>
    <span className="sr-only">not stated</span>
  </>
);

/** Pay in the narrow desktop column: the figure, with the period in small type below it, so a long range never runs into the deadline. */
const payCell = (short: string) => {
  const { figure, period } = payParts(short);
  return (
    <>
      <span className="whitespace-nowrap">{figure}</span>
      {period && <span className="block text-[12px] text-dim">{period}</span>}
    </>
  );
};

const statusColor = (x: Item) =>
  x.status === "closed" ? "text-closed" : x.status === "soon" || x.urgent ? "text-soon" : "text-signal";

/** The list on the home page and the city pages. The page carries the first page of the plain view (`view`); every
 * role comes from /roles.json right after, and a link with its own filters waits for that. */
export default function RoleFinder({
  view,
  countries,
  now,
  scope,
}: {
  view: StartView;
  countries: CountryOption[];
  now: string;
  /** A city page: only these roles, by key. No country menu there, and the profile filter starts off, since a
   * profile with other countries in it would empty the list. */
  scope?: { place: string; keys: string[] };
}) {
  const [all, setAll] = useState<Item[] | null>(null);
  const [failed, setFailed] = useState(false);
  const inScope = useMemo(() => (scope ? new Set(scope.keys) : null), [scope]);
  const items = useMemo(() => (all && inScope ? all.filter((x) => inScope.has(x.key)) : (all ?? view.first)), [all, inScope, view.first]);
  const ready = all !== null || failed;
  const [f, setF] = useState<Filters>(start);
  // false until the filters have been read from the URL; the list doesn't write the URL before that
  const [urlRead, setUrlRead] = useState(false);
  const pathname = usePathname();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [saved, setSaved] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const [shareLink, setShareLink] = useState("");
  const [page, setPage] = useState(1);
  const [per, setPer] = useState(FIRST_PAGE);
  // keys from a ?saved= link, added once every role has loaded
  const savedKeys = useRef<string[]>([]);
  // phone rows opened at least once: their details are only built then, which keeps the page small
  const [seen, setSeen] = useState<Set<string>>(new Set());
  const saw = (id: string) => setSeen((cur) => (cur.has(id) ? cur : new Set(cur).add(id)));
  // roles added since the visitor's previous visit (a day, not a moment), on top of the ones from this week
  const [since, setSince] = useState<string | null>(null);
  // desktop rows whose details are open
  const [openRows, setOpenRows] = useState<Set<string>>(new Set());
  const flipRow = (id: string) =>
    setOpenRows((cur) => {
      const next = new Set(cur);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const search = useRef<HTMLInputElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  // Smart compact bar on phones: slides in under the header when scrolling back up past the filter bar
  const [floatingBar, setFloatingBar] = useState(false);
  useEffect(() => {
    let lastY = window.scrollY;
    const onScroll = () => {
      if (window.innerWidth >= 768 || !bar.current) {
        setFloatingBar(false);
        return;
      }
      const y = window.scrollY;
      const past = bar.current.getBoundingClientRect().bottom < 56;
      const up = y < lastY - 6;
      const down = y > lastY + 10;
      if (!past || down) setFloatingBar(false);
      else if (up) setFloatingBar(true);
      lastY = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  // the countries: a button in the row opens them under it, so the count and the list stay in view while you pick
  const [countryOpen, setCountryOpen] = useState(false);
  const countryButton = useRef<HTMLButtonElement>(null);
  const countryPanel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (countryOpen) countryPanel.current?.focus({ preventScroll: true });
  }, [countryOpen]);
  // the visitor's country, from the time zone, for the order of the chips; empty on the server and when unknown
  const [home, setHome] = useState<string[]>([]);
  useEffect(() => {
    try {
      const code = zoneCountry[Intl.DateTimeFormat().resolvedOptions().timeZone];
      if (code) setHome([code]);
    } catch {
      // no time zone: the countries with the most roles lead
    }
  }, []);
  // set when a page button is clicked, so that step gets its own history entry for the back button
  const pushNext = useRef(false);

  // filters from the URL (?q=&status=&type=&field=&country=) and old #country links
  useEffect(() => {
    const bySlug = (slug: string) => countries.find((k) => k.slug === slug || k.code.toLowerCase() === slug)?.code ?? "";
    // scroll after the filtered list has rendered, else the browser lands somewhere above it
    const toList = () => setTimeout(() => top.current?.scrollIntoView(), 60);
    const read = () => {
      const p = new URLSearchParams(location.search);
      const fromHash = scope ? "" : bySlug(location.hash.slice(1));
      // ?country=netherlands, as in the mails and on the posters, or several joined by a dot: ?country=netherlands.germany
      const fromUrl = (p.get("country") ?? "").split(/[.,\s]+/).map(bySlug).filter(Boolean);
      // a link with its own filters shows those; a plain visit starts with the roles that fit the profile
      const me = readProfile();
      setProfile(me);
      const ownFilters = ["q", "status", "type", "field", "country", "level", "visa", "english", "clearance", "relocation", "test", "sort", "saved", "all"].some((k) => p.has(k)) || !!fromHash;
      setF({
        q: p.get("q") ?? "",
        status: (["open", "soon", "new", "all"] as const).find((s) => s === p.get("status")) ?? "open",
        kind: kinds.find((k) => k.toLowerCase() === p.get("type")) ?? "",
        field: fields.find((x) => fold(x).replace(/ /g, "-") === p.get("field")) ?? "",
        countries: scope ? [] : inOrder(fromUrl.length ? fromUrl : [fromHash], countries),
        saved: false,
        level: levels.find((l) => l.value === p.get("level"))?.value ?? "",
        visa: p.get("visa") === "1",
        english: p.get("english") === "1",
        noClearance: p.get("clearance") === "no",
        relocation: p.get("relocation") === "1",
        test: p.get("test") === "none" ? "none" : (testTools.find((t) => toolSlug(t.name) === p.get("test"))?.name ?? ""),
        sort: p.get("sort") === "pay" ? "pay" : p.get("sort") === "new" ? "new" : "deadline",
        fit: !!me && !ownFilters && !scope,
      });
      // blocked storage gives null: then only "new this week" shows
      setSince(visitSince());
      const perFromUrl = Number(p.get("per"));
      let perStored = 0;
      try {
        perStored = Number(localStorage.getItem(PER_KEY));
      } catch {
        // blocked storage: the default is fine
      }
      setPer(PER_PAGE.find((n) => n === perFromUrl) ?? PER_PAGE.find((n) => n === perStored) ?? FIRST_PAGE);
      setPage(Math.max(1, Math.floor(Number(p.get("page")) || 1)));
      // ?saved=key.key.key from "open on another device": those roles are added once the list has loaded
      savedKeys.current = (p.get("saved") ?? "").split(".").filter(Boolean);
      if (savedKeys.current.length) setF((x) => ({ ...x, saved: true }));
      setSaved(readSaved());
      if (fromHash || p.get("q")) toList();
      setUrlRead(true);
    };
    // A link inside the site (a country in a row, "search on the front page") puts its address in the bar only after
    // this has run, so read the URL once the bar shows this page. A link from a mail or a poster is there at once.
    const here = () => location.pathname.replace(/\/+$/, "") === pathname.replace(/\/+$/, "");
    let tries = 0;
    let timer = 0;
    const whenHere = () => {
      if (here() || ++tries > 50) read();
      else timer = window.setTimeout(whenHere, 10);
    };
    whenHere();
    const onHash = () => {
      const code = bySlug(location.hash.slice(1));
      if (code && !scope) {
        setF((x) => ({ ...x, countries: [code] }));
        setPage(1);
        toList();
      }
    };
    window.addEventListener("hashchange", onHash);
    // back and forward: the filters and the page of that step, from its URL
    const onPop = () => read();
    window.addEventListener("popstate", onPop);
    // "/" jumps to the search box
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(t.tagName)) {
        e.preventDefault();
        search.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    const onProfile = () => setProfile(readProfile());
    window.addEventListener(PROFILE_EVENT, onProfile);
    return () => {
      clearTimeout(timer);
      window.removeEventListener(PROFILE_EVENT, onProfile);
      window.removeEventListener("hashchange", onHash);
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("keydown", onKey);
    };
  }, [countries, scope, pathname]);

  // every role, right after the first paint
  useEffect(() => {
    let gone = false;
    // no-cache asks the server whether the copy is still current, so a new build shows at once
    fetch("/roles.json", { cache: "no-cache" })
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.json() as Promise<{ items: Item[] }>;
      })
      .then((d) => !gone && setAll(d.items))
      .catch(() => {
        if (gone) return;
        setFailed(true);
        setNotice("The full list didn't load. Reload the page to try again.");
      });
    return () => {
      gone = true;
    };
  }, []);

  // the roles from a ?saved= link
  useEffect(() => {
    const keys = savedKeys.current;
    if (!all || !keys.length) return;
    savedKeys.current = [];
    const ids = all.filter((x) => keys.includes(x.key)).map((x) => x.id);
    const mine = readSaved();
    const merged = [...new Set([...mine, ...ids])];
    const added = merged.length - mine.length;
    writeSaved(merged);
    setSaved(merged);
    setNotice(added ? `Added ${added} saved ${added === 1 ? "role" : "roles"} from the link.` : "Those roles were already saved here.");
    if (!ids.length) setF((x) => ({ ...x, saved: false }));
  }, [all]);

  // keep the URL in step, so a filtered list can be shared as a link
  useEffect(() => {
    // not before the filters have been read from it, or the first run would wipe them
    if (!urlRead) return;
    const p = new URLSearchParams();
    if (f.q) p.set("q", f.q);
    if (f.status !== "open") p.set("status", f.status);
    if (f.kind) p.set("type", f.kind.toLowerCase());
    if (f.field) p.set("field", fold(f.field).replace(/ /g, "-"));
    if (f.countries.length) p.set("country", f.countries.map((c) => countries.find((k) => k.code === c)?.slug).filter(Boolean).join("."));
    if (f.level) p.set("level", f.level);
    if (f.visa) p.set("visa", "1");
    if (f.english) p.set("english", "1");
    if (f.noClearance) p.set("clearance", "no");
    if (f.relocation) p.set("relocation", "1");
    if (f.test) p.set("test", f.test === "none" ? "none" : toolSlug(f.test));
    if (f.sort !== "deadline") p.set("sort", f.sort);
    // turned off by hand: keep it off on reload. A city page starts with it off anyway.
    if (profile && !f.fit && !p.size && !scope) p.set("all", "1");
    if (page > 1) p.set("page", String(page));
    if (per !== 25) p.set("per", String(per));
    // keep what the list doesn't write itself, like ?ref= from a mail or a poster: GoatCounter counts after the page
    // has loaded and reads it from the URL then
    for (const [k, v] of new URLSearchParams(location.search)) if (!OWN.includes(k)) p.append(k, v);
    const qs = p.toString();
    const url = `${location.pathname}${qs ? `?${qs}` : ""}${countries.some((k) => `#${k.slug}` === location.hash) ? "" : location.hash}`;
    if (url !== location.pathname + location.search + location.hash) {
      if (pushNext.current) history.pushState(null, "", url);
      else history.replaceState(null, "", url);
    }
    pushNext.current = false;
  }, [f, countries, page, per, profile, scope, urlRead]);

  const isNew = (x: Item) => x.fresh || (since !== null && x.added > since && x.status !== "closed");

  const index = useMemo(() => new Map(items.map((x) => [x.id, searchable([x.company, x.title, x.city, x.countryName, x.field, x.kind])])), [items]);
  // every filter except the country and the status: the numbers in the country picker come from this
  const anyCountry = useMemo(() => {
    const test = query(f.q);
    return items.filter((x) => {
      if (f.kind && x.kind !== f.kind) return false;
      if (f.field && x.field !== f.field) return false;
      if (f.saved && !saved.includes(x.id)) return false;
      // a role that names no level fits every level
      if (f.level && x.levels && !x.levels.includes(f.level)) return false;
      if (f.visa && x.workRights) return false;
      if (f.english && x.languages.length) return false;
      if (f.noClearance && x.clearance) return false;
      if (f.relocation && !x.relocation) return false;
      if (f.test === "none" ? x.tests.length > 0 : f.test && !x.tests.includes(f.test)) return false;
      if (f.fit && profile && !fits(x, profile)) return false;
      if (test && !test(index.get(x.id)!)) return false;
      return true;
    });
  }, [items, index, f.q, f.kind, f.field, f.saved, f.level, f.visa, f.english, f.noClearance, f.relocation, f.test, f.fit, profile, saved]);
  // every filter except the status, so the status chips can say how many each one would show
  const matched = useMemo(() => (f.countries.length ? anyCountry.filter((x) => f.countries.includes(x.country)) : anyCountry), [anyCountry, f.countries]);

  const statusOk = (x: Item) =>
    f.status === "open" ? x.status === "open" || x.status === "rolling" : f.status === "soon" ? x.status === "soon" : f.status === "new" ? isNew(x) : true;
  const shown = useMemo(() => matched.filter(statusOk), [matched, f.status, since]);
  // next to each country in the picker: how many roles it has with the other filters as they are
  const perCountry = useMemo(() => {
    const m = new Map<string, number>();
    for (const x of anyCountry) if (statusOk(x)) m.set(x.country, (m.get(x.country) ?? 0) + 1);
    return m;
  }, [anyCountry, f.status, since]);
  // highest stated pay first, then figures without a period, then the rest in deadline order; or the newest first
  const sorted = useMemo(() => {
    // newest: the day the job board says it went up, else the day it came on the list
    if (f.sort === "new") return [...shown].sort((a, b) => (b.posted ?? b.added).localeCompare(a.posted ?? a.added));
    if (f.sort !== "pay") return shown;
    const rank = (x: Item) => (x.pay?.month !== undefined ? 0 : x.pay ? 1 : 2);
    return [...shown].sort((a, b) => rank(a) - rank(b) || (b.pay?.month ?? 0) - (a.pay?.month ?? 0));
  }, [shown, f.sort]);
  // by pay each role keeps its own figure, so only the same role in several cities shares a row
  const rows = useMemo(() => toRows(sorted, f.sort !== "pay"), [sorted, f.sort]);
  // headings by deadline only in the deadline order, with the number of roles under each
  const headings = f.sort === "deadline";
  const perHeading = useMemo(() => {
    const m = new Map<string, number>();
    if (headings)
      for (const r of rows) {
        const h = closesGroup(r.items[0], now);
        m.set(h, (m.get(h) ?? 0) + r.items.length);
      }
    return m;
  }, [rows, headings, now]);
  const filtered = f.q || f.status !== "open" || f.kind || f.field || f.countries.length > 0 || f.saved || f.level || f.visa || f.english || f.noClearance || f.relocation || f.test || f.sort !== "deadline";
  // before every role has loaded: the plain view shows the first page and the build's numbers, any other view waits
  const waiting = !ready && !!(filtered || f.fit || page > 1 || per !== FIRST_PAGE);
  const pre = !ready && !waiting;
  const shownCount = pre ? view.shown : shown.length;
  const withPay = pre ? view.withPay : shown.filter((x) => x.pay).length;
  const counts = pre
    ? { open: view.shown, soon: view.soon, new: view.fresh }
    : {
        open: matched.filter((x) => x.status === "open" || x.status === "rolling").length,
        soon: matched.filter((x) => x.status === "soon").length,
        new: matched.filter(isNew).length,
      };
  const heads = pre ? new Map(view.perHeading) : perHeading;
  // the test tools some company on the list names, with how many open roles name each, for "More filters"
  const tools = useMemo(() => {
    const m = new Map<string, number>();
    for (const x of items) if (x.status === "open" || x.status === "rolling") for (const t of x.tests) m.set(t, (m.get(t) ?? 0) + 1);
    return testTools.filter((t) => m.has(t.name)).map((t) => ({ name: t.name, count: m.get(t.name)! }));
  }, [items]);

  const pages = Math.max(1, Math.ceil((pre ? view.rows : rows.length) / per));
  const cur = Math.min(page, pages);
  const first = (cur - 1) * per;
  const onPage = rows.slice(first, first + per);

  // a new filter starts again at page 1
  const set = (patch: Partial<Filters>) => {
    setF((x) => ({ ...x, ...patch }));
    setPage(1);
  };
  const nameOf = (code: string) => countries.find((k) => k.code === code)?.name ?? code;
  // the chips: the countries in the visitor's profile, else their own country, then the ones with the most roles.
  // The order stays put while the filters change, so a chip never jumps away from a finger.
  const chipOrder = useMemo(() => {
    const lead = profile?.countries?.length ? profile.countries : home;
    const byOpen = [...countries].sort((a, b) => (b.open ?? b.count) - (a.open ?? a.count));
    return [...byOpen.filter((k) => lead.includes(k.code)), ...byOpen.filter((k) => !lead.includes(k.code))];
  }, [countries, home, profile]);
  // phones scroll the chips sideways: a fade at the right edge says there is more, and goes at the end of the row
  const chipRow = useRef<HTMLDivElement>(null);
  const [chipsMore, setChipsMore] = useState(false);
  const chipsScrolled = () => {
    const el = chipRow.current;
    if (el) setChipsMore(el.scrollWidth - el.scrollLeft - el.clientWidth > 8);
  };
  useEffect(() => {
    chipsScrolled();
    window.addEventListener("resize", chipsScrolled);
    return () => window.removeEventListener("resize", chipsScrolled);
  }, [chipOrder]);
  // the number on a chip: live once every role is in, the build's own count before that
  const chipCount = (k: CountryOption) => (ready ? (perCountry.get(k.code) ?? 0) : pre ? (k.open ?? null) : null);
  const toggleCountry = (code: string) =>
    set({ countries: f.countries.includes(code) ? f.countries.filter((c) => c !== code) : inOrder([...f.countries, code], countries) });
  const closeCountries = () => {
    setCountryOpen(false);
    countryButton.current?.focus({ preventScroll: true });
  };
  /** A country clicked in the list joins the filter, and the list starts again at the top. */
  const pickCountry = (e: React.MouseEvent, code: string) => {
    // a new tab or window opens the link itself
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    set({ countries: inOrder([...f.countries, code], countries) });
    // after the shorter list has rendered, else the browser lands somewhere below the top
    setTimeout(() => top.current?.scrollIntoView(), 60);
  };
  const goTo = (n: number) => {
    if (n === cur) return;
    pushNext.current = true;
    setPage(n);
    top.current?.scrollIntoView();
  };
  const changePer = (n: number) => {
    // stay near the same roles: keep the first role of this page on screen
    setPage(Math.floor(first / n) + 1);
    setPer(n);
    try {
      localStorage.setItem(PER_KEY, String(n));
    } catch {
      // blocked storage: the choice holds until the page closes
    }
  };
  const toggleSave = (id: string, quiet = false) => {
    if (!quiet) toast(saved.includes(id) ? "Removed from your list" : "Saved to your list", () => toggleSave(id, true));
    setSaved((cur) => {
      const next = cur.includes(id) ? cur.filter((s) => s !== id) : [...cur, id];
      writeSaved(next);
      return next;
    });
  };
  /** Saves every role in a merged row, or takes them all off when they are all saved already. Undo puts those roles
   * back the way they were and leaves what was saved or removed since alone. */
  const toggleSaveAll = (ids: string[]) => {
    const all = ids.every((id) => saved.includes(id));
    const were = ids.filter((id) => saved.includes(id));
    const write = (next: string[]) => {
      writeSaved(next);
      return next;
    };
    toast(all ? `Removed ${ids.length} roles from your list` : `Saved ${ids.length} roles to your list`, () =>
      setSaved((cur) => write(all ? [...new Set([...cur, ...ids])] : cur.filter((s) => !ids.includes(s) || were.includes(s)))),
    );
    setSaved((cur) => write(all ? cur.filter((s) => !ids.includes(s)) : [...new Set([...cur, ...ids])]));
  };
  const savedItems = items.filter((x) => saved.includes(x.id));
  const stillLoading = () => {
    if (ready) return false;
    setNotice("The list is still loading. Try again in a second.");
    return true;
  };
  const downloadCalendar = () => {
    if (stillLoading()) return;
    const events = eventsFor(savedItems);
    if (events.length === 0) {
      setNotice("None of your saved roles has a date in the posting yet, so there's nothing to put in a calendar.");
      return;
    }
    const blob = new Blob([toIcs("internradar, my saved roles", events)], { type: "text/calendar" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "internradar-saved.ics";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    setNotice(
      events.length === 1
        ? "Downloaded 1 date. Open the file to add it to your calendar."
        : `Downloaded ${events.length} dates. Open the file to add them to your calendar.`,
    );
  };
  const copyLink = async () => {
    if (stillLoading()) return;
    const link = `${location.origin}/?saved=${savedItems.map((x) => x.key).join(".")}`;
    setShareLink(link);
    try {
      await navigator.clipboard.writeText(link);
      setNotice("Link copied. Open it on your other device to get the same saved list.");
    } catch {
      setNotice("Copy the link below and open it on your other device.");
    }
  };
  const profileText = profile ? profileWords(profile, nameOf) : null;
  // the filters from "More filters" that are on, each with a way to turn it off from the list
  const on: { label: string; clear: Partial<Filters> }[] = [
    ...(f.fit && profileText ? [{ label: "Fits my profile", clear: { fit: false } }] : []),
    ...(f.status === "new" ? [{ label: "New", clear: { status: "open" as StatusFilter } }] : []),
    ...(f.status === "all" ? [{ label: "Also closed", clear: { status: "open" as StatusFilter } }] : []),
    ...(f.field ? [{ label: f.field, clear: { field: "" } }] : []),
    ...(f.level ? [{ label: levels.find((l) => l.value === f.level)?.label ?? f.level, clear: { level: "" as const } }] : []),
    ...(f.visa ? [{ label: "I need a visa", clear: { visa: false } }] : []),
    ...(f.english ? [{ label: "English only", clear: { english: false } }] : []),
    ...(f.noClearance ? [{ label: "No security clearance", clear: { noClearance: false } }] : []),
    ...(f.relocation ? [{ label: "Relocation help named", clear: { relocation: false } }] : []),
    ...(f.test ? [{ label: f.test === "none" ? "No test tool named" : `Test: ${f.test}`, clear: { test: "" } }] : []),
    ...(f.saved ? [{ label: "Only saved", clear: { saved: false } }] : []),
  ];
  const day = (x: Item) => closesShort(x, headings) ?? shortWhen(x);
  const newBadge = (
    <span className="mono mr-1.5 inline-block rounded-[2px] bg-ink px-1.5 py-px align-[1px] text-[12px] font-semibold tracking-[0.04em] text-bg uppercase">
      New
    </span>
  );

  /** Details under an expanded role: dates, process, pay, rules and actions. */
  const details = (x: Item) => (
    <div className="space-y-2">
      <p className={`mono text-[12px] tracking-[0.02em] ${x.old ? "text-soon" : "text-dim"}`}>
        {x.when} · {x.kind} · {x.field}
        {!x.start || /^not stated/i.test(x.start) ? "" : ` · Starts ${x.start}`}
        {x.posted && postedWords(x.posted, now) ? ` · ${postedWords(x.posted, now)}` : ""} · Checked {shortDate(x.checked)}
        {x.old ? " (over 3 months ago)" : ""}
      </p>
      <p className="font-serif text-[15px] leading-[1.5] text-ink">
        <Process x={x} />
      </p>
      {x.pay && (
        <p className="font-sans text-[14px] text-ink">
          <span className="mono text-[12px] font-semibold tracking-[0.04em] uppercase text-muted">Pay · </span>
          {x.pay.label}
        </p>
      )}
      {x.tests.length > 0 && (
        <p className="font-sans text-[14px] text-muted">
          <span className="mono text-[12px] font-semibold tracking-[0.04em] uppercase text-ink">Online rounds · </span>
          {x.tests.map(toolWords).join(", ")}, as {x.company} names them in its hiring steps.
        </p>
      )}
      {x.languages.length > 0 && <p className="font-sans text-[13.5px] text-muted">Asks for {x.languages.join(" and ")}.</p>}
      {x.clearance && <p className="font-sans text-[13.5px] text-muted">Needs a security clearance, or the right to get one.</p>}
      {x.relocation && <p className="font-sans text-[13.5px] text-muted">{x.company} names help with moving or housing. The role page quotes it.</p>}
      {x.reapply && (
        <p className="font-sans text-[14px] text-soon">
          <span className="mono text-[12px] font-semibold tracking-[0.04em] uppercase">Re-apply rule · </span>
          {x.reapply}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2.5 pt-2">
        <a
          href={x.source}
          target="_blank"
          rel="noreferrer"
          className="mono inline-flex h-11 items-center gap-1.5 rounded-[2px] bg-ink px-3.5 text-[12px] font-semibold tracking-[0.06em] uppercase text-bg transition-opacity hover:opacity-90"
          data-track="posting"
        >
          Apply on site
          <Icon name="ext" className="h-3.5 w-3.5" />
          <NewTab />
        </a>
        <Link
          href={`/companies/${x.slug}/`}
          className="mono inline-flex h-11 items-center rounded-[2px] border border-ink px-3.5 text-[12px] font-semibold tracking-[0.04em] uppercase text-ink transition-colors hover:bg-raised"
        >
          How {x.company} hires →
        </Link>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-0 font-sans text-[13.5px] text-muted">
        <Link href={roleHref(x.key)} className="link inline-flex min-h-11 items-center font-medium">
          Role sheet
        </Link>
        <ShareButton
          compact
          title={`${x.title} at ${x.company}`}
          text={`${x.company} — ${x.title} (${x.city}). ${x.when}${x.pay ? ` · ${x.pay.short}` : ""}`}
          path={roleHref(x.key)}
        />
        {!scope && x.countryName && !f.countries.includes(x.country) && (
          <a href={countryHref(x.country)} onClick={(e) => pickCountry(e, x.country)} className="link inline-flex min-h-11 items-center md:hidden">
            {x.countryName} only
          </a>
        )}
        <AddToCalendar events={eventsFor([x])} file={`/cal/${x.key}.ics`} className="inline-flex min-h-11 items-center" />
        <a href={reportUrl(x)} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center text-dim underline underline-offset-2 hover:text-ink">
          Report error
          <span className="sr-only"> in {x.title} at {x.company}</span>
          <NewTab />
        </a>
      </div>
    </div>
  );

  const saveButton = (x: Item, align: string, size: string) => {
    const isSaved = saved.includes(x.id);
    return (
      <button
        type="button"
        onClick={() => toggleSave(x.id)}
        aria-pressed={isSaved}
        data-track={isSaved ? "unsave" : "save"}
        className={`flex h-11 w-11 items-center ${align} ${isSaved ? "text-accent" : "text-dim hover:text-ink"}`}
      >
        <Icon name="bookmark" filled={isSaved} className={size} />
        <span className="sr-only">
          Save {x.title} at {x.company}
        </span>
      </button>
    );
  };

  const howLine = (x: Item, className: string) => <HowLine x={x} className={className} />;
  /** How old the newest posting in a merged row is, "" when no board says. */
  const newestAge = (r: Row) => {
    const d = r.items.map((y) => y.posted ?? "").sort().at(-1);
    const a = d ? postedAgo(d, now) : "";
    return a === "today" ? "today" : a;
  };
  /** How old the posting is, under the place on desktop, when the job board says when it went up. */
  const age = (x: Item) => {
    const a = x.posted ? postedAgo(x.posted, now) : "";
    return a ? <span className="block text-[12px] text-dim" title={`The job board says it went up on ${shortDate(x.posted!)}`}>{a === "today" ? "Posted today" : a}</span> : null;
  };

  /** The bookmark of a merged row: it saves all its roles. Partly saved shows in colour, not filled. */
  const groupSave = (r: Row, align: string, size: string) => {
    const ids = r.items.map((x) => x.id);
    const n = ids.filter((id) => saved.includes(id)).length;
    const all = n === ids.length;
    return (
      <button
        type="button"
        onClick={() => toggleSaveAll(ids)}
        aria-pressed={all}
        data-track={all ? "unsave-group" : "save-group"}
        className={`flex h-11 w-11 items-center ${align} ${n ? "text-accent" : "text-dim hover:text-ink"}`}
      >
        <Icon name="bookmark" filled={all} className={size} />
        <span className="sr-only">
          Save all {ids.length} roles: {r.title} at {r.items[0].company}
        </span>
      </button>
    );
  };

  /** A heading above a row when the deadline group changes, and above the first row of a page. */
  const headingOf = (r: Row, i: number) => {
    if (!headings) return null;
    const h = closesGroup(r.items[0], now);
    return i === 0 || closesGroup(onPage[i - 1].items[0], now) !== h ? h : null;
  };
  const headingCount = (h: string) => {
    const n = heads.get(h) ?? 0;
    return `${n} ${n === 1 ? "role" : "roles"}`;
  };
  const chip = (r: Row, open: boolean, scopeName?: "outer" | "inner") => (
    <CountChip text={r.chip ?? ""} open={open} scope={scopeName} />
  );

  // the country after the city, unless one country is picked already or the page is about one city
  const withCountry = (x: Item) => !(f.countries.length === 1 || scope || !x.countryName || x.city.includes(x.countryName));
  const place = (x: Item) => (withCountry(x) ? [x.city, x.countryName].filter(Boolean).join(", ") : x.city);
  // a row's country only when every role in it is in that country
  const rowCountry = (r: Row) => {
    const names = new Set(r.items.map((y) => y.countryName));
    return !(f.countries.length === 1 || scope || names.size !== 1 || !r.items[0].countryName);
  };
  const placeOf = (r: Row) => (rowCountry(r) ? `${citiesOf(r)}, ${r.items[0].countryName}` : citiesOf(r));
  // desktop: the same, with the country as a link that picks it, unless it is in the filter already
  const countryOf = (x: Item) =>
    f.countries.includes(x.country) ? x.countryName : <CountryLink code={x.country} name={x.countryName} onClick={(e) => pickCountry(e, x.country)} />;
  const placeCell = (x: Item) =>
    withCountry(x) ? (
      <>
        {x.city && `${x.city}, `}
        {countryOf(x)}
      </>
    ) : (
      x.city
    );
  const placeOfCell = (r: Row) =>
    rowCountry(r) ? (
      <>
        {citiesOf(r)}, {countryOf(r.items[0])}
      </>
    ) : (
      citiesOf(r)
    );

  /** Desktop: one role as a table row, with its details below when open. `inner` for a role inside a merged row. */
  const itemRow = (x: Item, inner = false) => {
    const open = openRows.has(x.id);
    return (
      <Fragment key={x.id}>
        <tr className={`border-line transition-colors ${open ? "bg-surface" : `border-b hover:bg-surface/70 ${inner ? "bg-surface/40" : ""}`}`}>
          <td className="align-top">{saveButton(x, "justify-center", "h-[17px] w-[17px]")}</td>
          <td className="py-3 pr-3 align-top leading-snug">
            {!inner && (
              <Link href={`/companies/${x.slug}/`} className="font-display text-[14.5px] font-bold text-ink hover:underline">
                {x.company}
              </Link>
            )}
          </td>
          <td className="py-1.5 pr-3 align-top">
            <button
              type="button"
              onClick={() => flipRow(x.id)}
              aria-expanded={open}
              className={`flex min-h-9 w-full items-start py-1.5 text-left font-serif font-semibold leading-snug text-ink cursor-pointer ${inner ? "pl-3 text-[15px]" : "text-[16.5px]"}`}
            >
              <span>
                {isNew(x) && newBadge}
                <span className="hover:underline">{x.title}</span>
                <CountChip text="" open={open} />
              </span>
            </button>
            {!inner && !open && howLine(x, "-mt-1 mb-1.5 text-[12.5px]")}
          </td>
          <td className="py-3 pr-3 align-top font-sans text-[12.5px] leading-snug text-muted">
            {placeCell(x)}
            {age(x)}
          </td>
          <td className="mono py-3 pr-3 text-right align-top text-[12.5px] font-semibold leading-snug text-ink">
            {x.pay ? payCell(x.pay.short) : notStated}
          </td>
          <td className={`mono py-3 pr-2 text-right align-top text-[12px] font-semibold tracking-[0.03em] leading-snug whitespace-nowrap uppercase ${statusColor(x)}`}>
            {day(x)}
          </td>
        </tr>
        {open && (
          <tr className="border-b border-line bg-surface">
            <td />
            <td colSpan={5} className="pr-5 pb-4 pt-0.5 text-[14.5px] leading-[1.5]">
              {details(x)}
            </td>
          </tr>
        )}
      </Fragment>
    );
  };

  /** Desktop: a row with several roles. The count indicator opens the roles, each with its own bookmark and details. */
  const groupRow = (r: Row) => {
    const x = r.items[0];
    const pay = payOf(r);
    const open = openRows.has(`group:${r.id}`);
    return (
      <Fragment key={r.id}>
        <tr className={`border-line transition-colors hover:bg-surface/70 ${open ? "bg-surface/60" : "border-b"}`}>
          <td className="align-top">{groupSave(r, "justify-center", "h-[17px] w-[17px]")}</td>
          <td className="py-3 pr-3 align-top leading-snug">
            <Link href={`/companies/${x.slug}/`} className="font-display text-[14.5px] font-bold text-ink hover:underline">
              {x.company}
            </Link>
            {r.chip && (
              <button
                type="button"
                onClick={() => flipRow(`group:${r.id}`)}
                className="mono mt-0.5 block text-[12px] font-medium tracking-[0.03em] uppercase text-accent cursor-pointer hover:underline"
              >
                {r.chip} {open ? "▴" : "▾"}
              </button>
            )}
          </td>
          <td className="py-1.5 pr-3 align-top">
            <button
              type="button"
              onClick={() => flipRow(`group:${r.id}`)}
              aria-expanded={open}
              className="flex min-h-9 w-full items-start py-1.5 text-left font-serif text-[16.5px] font-semibold leading-snug text-ink cursor-pointer"
            >
              <span>
                {r.items.some(isNew) && newBadge}
                <span className="hover:underline">{r.title}</span>
              </span>
            </button>
            {howLine(x, "-mt-1 mb-1.5 text-[13px]")}
          </td>
          <td className="py-3 pr-3 align-top font-sans text-[13px] leading-snug text-muted">
            {placeOfCell(r)}
            {newestAge(r) && <span className="mono block text-[12px] text-dim">Newest {newestAge(r)}</span>}
          </td>
          <td className="mono py-3 pr-3 text-right align-top text-[13px] font-semibold leading-snug text-ink">
            {pay ? payCell(pay) : r.items.every((y) => !y.pay) ? notStated : ""}
          </td>
          <td className={`mono py-3 pr-2 text-right align-top text-[12px] font-semibold tracking-[0.03em] leading-snug whitespace-nowrap uppercase ${statusColor(x)}`}>
            {day(x)}
          </td>
        </tr>
        {open && r.items.map((y) => itemRow(y, true))}
      </Fragment>
    );
  };

  /** Phones: one role row; details open on tap. */
  const itemCard = (x: Item, inner = false) => {
    const hot = x.status === "soon" || x.urgent ? "font-semibold text-soon" : "text-dim";
    return (
      <li key={x.id} className={`relative border-line ${inner ? "border-t bg-surface/60 pl-3" : "border-b"}`}>
        <details className="group/inner" onToggle={(e) => e.currentTarget.open && saw(x.id)}>
          <summary className="block cursor-pointer list-none py-3 pr-11 group-open/inner:bg-surface group-open/inner:px-3 group-open/inner:-mx-3 group-open/inner:pr-12 [&::-webkit-details-marker]:hidden">
            {!inner && (
              <span className="flex items-baseline gap-2">
                <span className="min-w-0 flex-1 truncate">
                  {isNew(x) && newBadge}
                  <b className="mono text-[12.5px] font-semibold tracking-[0.04em] uppercase text-ink">{x.company}</b>
                </span>
                <span className={`mono shrink-0 text-[12px] tracking-[0.04em] whitespace-nowrap uppercase ${hot}`}>{day(x)}</span>
              </span>
            )}
            <span className={`block font-serif font-semibold leading-snug text-ink ${inner ? "text-[15.5px]" : "mt-1 text-[16.5px]"}`}>
              {inner && isNew(x) && newBadge}
              {x.title}
              <CountChip text="" scope="inner" />
            </span>
            {!inner && <span className="group-open/inner:hidden">{howLine(x, "mt-1 text-[13px]")}</span>}
            {inner ? (
              <span className="mt-1 flex items-baseline justify-between gap-2 font-sans text-[13px] text-muted">
                <span className="min-w-0 truncate">{place(x)}</span>
                <span className="flex shrink-0 items-baseline gap-2.5">
                  {x.pay?.short && <span className="mono text-[12.5px] font-semibold text-ink">{x.pay.short}</span>}
                  <span className={`mono text-[12px] uppercase ${hot}`}>{day(x)}</span>
                </span>
              </span>
            ) : (
              <span className="mt-1 flex items-baseline justify-between gap-2 font-sans text-[13px] text-muted">
                <span className="min-w-0 truncate">{[place(x), x.posted && postedAgo(x.posted, now)].filter(Boolean).join(" · ")}</span>
                {x.pay?.short && <span className="mono shrink-0 text-[12.5px] font-semibold text-ink">{x.pay.short}</span>}
              </span>
            )}
          </summary>
          {seen.has(x.id) && (
            <div className="-mx-3 border-t border-line bg-surface px-3 py-3.5 text-[14.5px] leading-[1.5]">
              {details(x)}
            </div>
          )}
        </details>
        <div className="absolute top-0.5 right-0">{saveButton(x, "justify-end", "h-[18px] w-[18px]")}</div>
      </li>
    );
  };

  /** Phones: a grouped row with several roles; uses `group/outer` independently from nested `group/inner` items. */
  const groupCard = (r: Row) => {
    const x = r.items[0];
    const hot = x.urgent ? "font-semibold text-soon" : "text-dim";
    const pay = payOf(r);
    return (
      <li key={r.id} className="relative border-b border-line">
        <details className="group/outer" onToggle={(e) => e.currentTarget.open && saw(`group:${r.id}`)}>
          <summary className="block cursor-pointer list-none py-3 pr-11 [&::-webkit-details-marker]:hidden">
            <span className="flex items-baseline gap-2">
              <span className="min-w-0 flex-1 truncate">
                {r.items.some(isNew) && newBadge}
                <b className="mono text-[12.5px] font-semibold tracking-[0.04em] uppercase text-ink">{x.company}</b>
                {chip(r, false, "outer")}
              </span>
              <span className={`mono shrink-0 text-[12px] tracking-[0.04em] whitespace-nowrap uppercase ${hot}`}>{day(x)}</span>
            </span>
            <span className="mt-1 block font-serif text-[16.5px] font-semibold leading-snug text-ink">{r.title}</span>
            {howLine(x, "mt-1 text-[13px]")}
            <span className="mt-1 flex items-baseline justify-between gap-2 font-sans text-[13px] text-muted">
              <span className="min-w-0 truncate">{[placeOf(r), newestAge(r) && `newest ${newestAge(r)}`].filter(Boolean).join(" · ")}</span>
              {pay && <span className="mono shrink-0 text-[12.5px] font-semibold text-ink">{pay}</span>}
            </span>
          </summary>
          {seen.has(`group:${r.id}`) && <ul className="mb-2 border-l-2 border-ink/20 pl-1">{r.items.map((y) => itemCard(y, true))}</ul>}
        </details>
        <div className="absolute top-0.5 right-0">{groupSave(r, "justify-end", "h-[18px] w-[18px]")}</div>
      </li>
    );
  };

  return (
    <div ref={top} id="roles" className="max-md:scroll-mt-16">
      {/* Smart compact bar on phones when scrolling back up past the filter bar */}
      <div
        aria-hidden={!floatingBar}
        inert={!floatingBar}
        className={`fixed inset-x-0 top-[53px] z-20 flex items-center justify-between gap-2 border-b border-ink bg-surface px-3 py-1.5 shadow-sm transition-transform duration-200 ease-out md:hidden print:hidden ${
          floatingBar ? "translate-y-0" : "-translate-y-full pointer-events-none"
        }`}
      >
        <button
          type="button"
          onClick={() => {
            top.current?.scrollIntoView({ behavior: "smooth" });
            setTimeout(() => search.current?.focus(), 250);
          }}
          className="mono flex h-11 min-w-0 flex-1 items-center gap-2 rounded-[2px] border border-line bg-bg px-2.5 text-[12px] tracking-[0.02em] text-muted cursor-pointer"
        >
          <Icon name="search" className="h-3.5 w-3.5 shrink-0 text-dim" />
          <span className="truncate">{f.q ? f.q : `Search ${shownCount} roles…`}</span>
        </button>
        {profileText && (
          <button
            type="button"
            aria-pressed={f.fit}
            onClick={() => set({ fit: !f.fit })}
            className={`mono h-11 shrink-0 rounded-[2px] border px-3 text-[12px] font-semibold tracking-[0.04em] uppercase cursor-pointer ${
              f.fit ? "border-accent bg-accent text-bg" : "border-ink text-ink"
            }`}
          >
            Fit
          </button>
        )}
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event(FILTERS_EVENT))}
          className="mono h-11 shrink-0 rounded-[2px] bg-ink px-3.5 text-[12px] font-semibold tracking-[0.05em] uppercase text-bg cursor-pointer"
        >
          Filters{on.length ? ` · ${String(on.length).padStart(2, "0")}` : ""}
        </button>
      </div>

      <div ref={bar} className="border-y border-ink">
        <div className="flex flex-col bg-surface md:flex-row md:items-stretch">
          <div className="flex min-w-0 flex-1 items-center gap-2.5 px-3">
            <label htmlFor="role-search" className="sr-only">
              Search companies, roles or cities
            </label>
            <Icon name="search" className="h-4 w-4 shrink-0 text-dim" />
            <input
              ref={search}
              id="role-search"
              type="search"
              value={f.q}
              onChange={(e) => set({ q: e.target.value })}
              placeholder="Search companies, roles, or cities…"
              autoComplete="off"
              className="h-11 min-w-0 flex-1 bg-transparent font-sans text-[16px] text-ink placeholder:text-dim focus:outline-none md:text-[15px]"
            />
          </div>

          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)_auto] border-t border-line md:flex md:items-stretch md:border-t-0">
            <ToolbarMenu
              id="role-type"
              label="Role type"
              value={f.kind}
              options={[{ value: "", label: "Type: All" }, ...kinds.map((k) => ({ value: k, label: k }))]}
              onChange={(v) => set({ kind: v })}
              className="md:border-l md:border-line"
            />
            <ToolbarMenu
              id="role-sort"
              label="Sort order"
              value={f.sort}
              options={[
                { value: "deadline", label: "Soonest" },
                { value: "pay", label: `Highest pay (${withPay})` },
                { value: "new", label: "Newest" },
              ]}
              onChange={(v) => set({ sort: v as Sort })}
              className="border-l border-line"
            />
            <FilterSheet
              f={f}
              set={set}
              count={shownCount}
              counts={counts}
              profile={profileText}
              on={on.length}
              saved={saved.length}
              tools={tools}
              onCalendar={downloadCalendar}
              onCopyLink={copyLink}
              triggerClassName="border-l border-ink"
            />
          </div>
        </div>

        {/* Country tabs */}
        {!scope && (
          <div
            ref={chipRow}
            onScroll={chipsScrolled}
            role="group"
            aria-label="Countries"
            className={`no-scrollbar flex items-center gap-4 overflow-x-auto border-t border-line bg-bg px-3 ${
              chipsMore ? "max-md:[mask-image:linear-gradient(to_right,#000_calc(100%-2.5rem),transparent)]" : ""
            }`}
          >
            <button
              type="button"
              aria-pressed={f.countries.length === 0}
              onClick={() => set({ countries: [] })}
              className={`mono flex h-11 shrink-0 items-center gap-1.5 border-b-2 text-[12px] tracking-[0.04em] whitespace-nowrap uppercase transition-colors cursor-pointer ${
                f.countries.length === 0
                  ? "border-ink font-semibold text-ink"
                  : "border-transparent font-medium text-muted hover:text-ink"
              }`}
            >
              <span>All</span>
              <span className={`text-[12px] font-normal ${f.countries.length === 0 ? "text-accent" : "text-dim"}`}>
                {pre ? view.shown : anyCountry.filter(statusOk).length}
              </span>
            </button>

            {chipOrder.map((k, i) => {
              const on = f.countries.includes(k.code);
              const n = chipCount(k);
              return (
                <button
                  key={k.code}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleCountry(k.code)}
                  data-track="country-chip"
                  className={`mono flex h-11 shrink-0 items-center gap-1.5 border-b-2 text-[12px] tracking-[0.04em] whitespace-nowrap uppercase transition-colors cursor-pointer ${
                    on
                      ? "border-ink font-semibold text-ink"
                      : "border-transparent font-medium text-muted hover:text-ink"
                  } ${i >= CHIPS_WIDE && !on ? "md:hidden" : ""}`}
                >
                  <span>{k.name}</span>
                  {n !== null && (
                    <span className={`text-[12px] font-normal ${on ? "text-accent" : "text-dim"}`}>{n}</span>
                  )}
                </button>
              );
            })}

            {countries.length > CHIPS_WIDE && (
              <button
                ref={countryButton}
                type="button"
                onClick={() => setCountryOpen((o) => !o)}
                aria-expanded={countryOpen}
                aria-controls="role-countries"
                data-track="countries-open"
                className={`mono ml-auto flex h-11 shrink-0 items-center gap-1 border-b-2 text-[12px] font-medium tracking-[0.04em] whitespace-nowrap uppercase transition-colors cursor-pointer max-md:hidden ${
                  countryOpen ? "border-accent text-accent" : "border-transparent text-link hover:text-ink"
                }`}
              >
                More
                <span aria-hidden="true" className="text-[12px]">
                  {countryOpen ? "▴" : "▾"}
                </span>
              </button>
            )}
          </div>
        )}
      </div>

      {countryOpen && !scope && (
        <div
          ref={countryPanel}
          id="role-countries"
          role="group"
          aria-labelledby="role-countries-title"
          tabIndex={-1}
          onKeyDown={(e) => e.key === "Escape" && closeCountries()}
          className="mt-2 rounded-[2px] border border-ink bg-surface p-4 focus:outline-none"
        >
          <div className="flex items-center justify-between gap-3">
            <p id="role-countries-title" className="mono text-[12px] font-semibold tracking-[0.06em] uppercase text-muted">
              Select one or more countries
            </p>
            {f.countries.length > 0 && (
              <button type="button" onClick={() => set({ countries: [] })} className="mono h-11 px-1 text-[12px] font-semibold tracking-[0.04em] uppercase text-link hover:underline cursor-pointer">
                Reset all
              </button>
            )}
          </div>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {countries.map((k) => {
              const on = f.countries.includes(k.code);
              return (
                <button
                  key={k.code}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleCountry(k.code)}
                  className={`min-h-11 rounded-[2px] border px-3 py-1.5 font-sans text-[14px] whitespace-nowrap cursor-pointer ${
                    on ? "border-ink bg-ink font-semibold text-bg" : "border-line bg-bg text-ink hover:border-ink"
                  }`}
                >
                  {k.name}
                  {ready && <span className={`mono ml-1.5 text-[12px] ${on ? "text-bg/80" : "text-dim"}`}>{perCountry.get(k.code) ?? 0}</span>}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={closeCountries}
            className="mono mt-3.5 h-11 w-full rounded-[2px] bg-ink px-5 text-[12px] font-semibold tracking-[0.06em] uppercase text-bg hover:opacity-90 md:w-auto cursor-pointer"
          >
            {waiting ? "Show roles" : `Show ${shownCount} ${shownCount === 1 ? "role" : "roles"} →`}
          </button>
        </div>
      )}

      {/* Results summary & active filters */}
      <div className="mt-3 mb-2">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <p aria-live="polite" className="mono text-[12px] font-semibold tracking-[0.05em] uppercase text-ink">
              {waiting ? (
                "Loading roles…"
              ) : (
                <>
                  {shownCount} {shownCount === 1 ? "role" : "roles"}
                  {f.status === "soon" ? " opening soon" : f.status === "new" ? " new" : ""}
                </>
              )}
            </p>
            {f.status === "soon" ? (
              <button
                type="button"
                onClick={() => set({ status: "open" })}
                className="mono inline-flex min-h-11 items-center text-[12px] font-medium tracking-[0.04em] uppercase text-link hover:underline cursor-pointer"
              >
                ← Back to open roles
              </button>
            ) : (
              counts.soon > 0 && (
                <button
                  type="button"
                  onClick={() => set({ status: "soon" })}
                  className="mono text-[12px] font-medium tracking-[0.04em] uppercase text-link hover:underline max-md:hidden cursor-pointer"
                >
                  Opening soon · {counts.soon}
                </button>
              )
            )}
            {profileText && (
              <button
                type="button"
                aria-pressed={f.fit}
                onClick={() => set({ fit: !f.fit })}
                className={`mono inline-flex h-11 items-center gap-1.5 rounded-[2px] border px-3 text-[12px] font-semibold tracking-[0.04em] uppercase transition-colors md:h-9 cursor-pointer ${
                  f.fit ? "border-accent bg-accent text-bg" : "border-line bg-surface text-ink hover:border-ink"
                }`}
              >
                My profile {f.fit ? "· on" : "· off"}
              </button>
            )}
          </div>
          {saved.length > 0 && (
            <Link
              href="/mine/"
              className="mono text-[12px] font-semibold tracking-[0.04em] uppercase text-accent hover:underline max-md:hidden"
              data-track="to-mine"
            >
              My applications · {saved.length} →
            </Link>
          )}
        </div>

        {(f.countries.length > 0 || on.length > 0 || filtered) && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {f.countries.map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => set({ countries: f.countries.filter((c) => c !== code) })}
                className="mono inline-flex h-11 items-center gap-1.5 rounded-[2px] border border-ink bg-surface px-3 text-[12px] font-medium tracking-[0.03em] whitespace-nowrap uppercase text-ink hover:bg-raised md:h-9 cursor-pointer"
              >
                {nameOf(code)}
                <Icon name="x" className="h-3.5 w-3.5" />
                <span className="sr-only">, remove this country</span>
              </button>
            ))}
            {on.map((x) => (
              <button
                key={x.label}
                type="button"
                onClick={() => set(x.clear)}
                className="mono inline-flex h-11 items-center gap-1.5 rounded-[2px] border border-ink bg-surface px-3 text-[12px] font-medium tracking-[0.03em] whitespace-nowrap uppercase text-ink hover:bg-raised md:h-9 cursor-pointer"
              >
                {x.label}
                <Icon name="x" className="h-3.5 w-3.5" />
                <span className="sr-only">, remove this filter</span>
              </button>
            ))}
            {filtered && (
              <button
                type="button"
                onClick={() => {
                  setF({ ...start, fit: f.fit });
                  setPage(1);
                }}
                className="mono h-11 px-2 text-[12px] font-semibold tracking-[0.04em] uppercase text-accent hover:underline md:h-9 cursor-pointer"
              >
                Clear all
              </button>
            )}
          </div>
        )}
      </div>

      <div aria-live="polite" className="font-sans text-[13.5px]">
        {notice && <p className="mb-2 border-l-2 border-accent bg-surface px-3 py-2 text-ink">{notice}</p>}
      </div>
      {shareLink && (
        <p className="mb-3 font-sans text-[13.5px]">
          <label htmlFor="share-link" className="text-muted">
            Link to your saved list:{" "}
          </label>
          <input
            id="share-link"
            readOnly
            value={shareLink}
            onFocus={(e) => e.currentTarget.select()}
            className="mt-1 h-9 w-full rounded-[2px] border border-ink bg-surface px-2.5 text-[13.5px] sm:w-[520px]"
          />
        </p>
      )}

      {waiting ? (
        <p className="border-t border-line py-8 font-serif text-[15px] text-muted">Loading the roles…</p>
      ) : shown.length === 0 ? (
        <p className="border-t border-line py-8 font-serif text-[15px] text-muted">
          {scope && !filtered && !f.fit
            ? `Nothing open in ${scope.place} right now.`
            : `No roles match. Try fewer filters${scope ? "" : ", or search for a city instead of a company"}.`}
        </p>
      ) : (
        <>
          <ul className={`md:hidden ${headings ? "" : "border-t border-line"}`}>
            {onPage.map((r, i) => {
              const h = headingOf(r, i);
              return (
                <Fragment key={r.id}>
                  {h && (
                    <li className={`flex items-baseline justify-between border-b-2 border-ink pb-1.5 ${i === 0 ? "pt-2" : "pt-6"}`}>
                      <span className="mono text-[12px] font-semibold tracking-[0.06em] uppercase text-ink">{h}</span>
                      <span className="mono text-[12px] text-dim">{headingCount(h)}</span>
                    </li>
                  )}
                  {r.items.length === 1 ? itemCard(r.items[0]) : groupCard(r)}
                  {!scope && cur === 1 && i === SHARE_AFTER - 1 && (
                    <li className="my-4 rounded-[2px] border border-line bg-surface px-4 py-3.5 text-[14.5px] leading-[1.5]">
                      <p className="mono text-[12px] font-semibold tracking-[0.06em] uppercase text-accent">Candidate reports</p>
                      <p className="mt-1 font-serif text-ink">
                        Applied to one of these? Tell the next student which test you got and how long it took. Anonymous, 60 seconds.
                      </p>
                      <Link
                        href={shareUrl()}
                        className="mono mt-1 inline-flex min-h-11 items-center text-[12px] font-semibold tracking-[0.05em] uppercase text-accent hover:underline"
                        data-track="share-from-list"
                      >
                        Share your process →
                      </Link>
                    </li>
                  )}
                </Fragment>
              );
            })}
          </ul>

          {/* Desktop table */}
          <table className="w-full table-fixed border-collapse text-left text-[15px] max-md:hidden">
            <caption className="sr-only">Roles that match the filters. Open a role for its process and links.</caption>
            <colgroup>
              <col className="w-10" />
              <col className="w-[152px]" />
              <col />
              <col className="w-[138px]" />
              <col className="w-[104px]" />
              <col className="w-[84px]" />
            </colgroup>
            <thead>
              <tr className="border-b-2 border-ink mono text-[12px] font-medium tracking-[0.06em] uppercase text-dim">
                <th scope="col">
                  <span className="sr-only">Saved</span>
                </th>
                <th scope="col" className="py-2.5 pr-3 font-medium">
                  Company
                </th>
                <th scope="col" className="py-2.5 pr-3 font-medium">
                  Role &amp; process
                </th>
                <th scope="col" className="py-2.5 pr-3 font-medium">
                  Location
                </th>
                <th scope="col" className="py-2.5 pr-3 text-right font-medium">
                  Pay
                </th>
                <th scope="col" className="py-2.5 pr-2 text-right font-medium">
                  Closes
                </th>
              </tr>
            </thead>
            <tbody>
              {onPage.map((r, i) => {
                const h = headingOf(r, i);
                return (
                  <Fragment key={r.id}>
                    {h && (
                      <tr className="border-b border-ink">
                        <th scope="colgroup" colSpan={6} className={`pb-2 text-left ${i === 0 ? "pt-4" : "pt-7"}`}>
                          <span className="font-display text-[18px] font-bold text-ink">{h}</span>
                          <span className="mono ml-2.5 text-[12px] font-normal tracking-[0.04em] uppercase text-dim">
                            {headingCount(h)}
                          </span>
                        </th>
                      </tr>
                    )}
                    {r.items.length === 1 ? itemRow(r.items[0]) : groupRow(r)}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </>
      )}

      {!waiting && shown.length > 0 && (
        <div className="mt-5 flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
          {pages > 1 ? (
            <nav aria-label="Pages">
              <ul className="flex flex-wrap items-center gap-1">
                <li>
                  <button
                    type="button"
                    onClick={() => goTo(cur - 1)}
                    disabled={cur === 1}
                    className="mono h-11 rounded-[2px] border border-line bg-surface px-3 text-[12px] font-medium tracking-[0.04em] uppercase text-ink hover:border-ink disabled:opacity-40 cursor-pointer"
                  >
                    ← Prev
                  </button>
                </li>
                {pageList(cur, pages).map((n, i) =>
                  n === "gap" ? (
                    <li key={`gap${i}`} aria-hidden="true" className="mono px-1.5 text-[12px] text-dim">
                      …
                    </li>
                  ) : (
                    <li key={n}>
                      <button
                        type="button"
                        onClick={() => goTo(n)}
                        aria-current={n === cur ? "page" : undefined}
                        className={`mono h-11 min-w-11 rounded-[2px] border px-2 text-[12.5px] cursor-pointer ${
                          n === cur
                            ? "border-ink bg-ink font-semibold text-bg"
                            : "border-line bg-surface text-ink hover:border-ink"
                        }`}
                      >
                        <span className="sr-only">Page </span>
                        {n}
                      </button>
                    </li>
                  ),
                )}
                <li>
                  <button
                    type="button"
                    onClick={() => goTo(cur + 1)}
                    disabled={cur === pages}
                    className="mono h-11 rounded-[2px] border border-line bg-surface px-3 text-[12px] font-medium tracking-[0.04em] uppercase text-ink hover:border-ink disabled:opacity-40 cursor-pointer"
                  >
                    Next →
                  </button>
                </li>
              </ul>
            </nav>
          ) : (
            <span />
          )}
          <span className="flex items-center gap-2 font-sans text-[13.5px] text-muted">
            <Select
              id="role-per-page"
              label="Roles per page"
              value={String(per)}
              onChange={(v) => changePer(Number(v))}
              className="h-11 rounded-[2px] border border-line text-[16px] md:text-[14px]"
            >
              {PER_PAGE.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </Select>
            <span aria-hidden="true" className="mono text-[12px] tracking-[0.04em] uppercase text-dim">
              per page
            </span>
          </span>
        </div>
      )}
    </div>
  );
}
