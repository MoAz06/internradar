// Postings that are gone but still answer 200. Some careers sites keep the posting's link alive and show a note
// where the job used to be ("Sorry, this position has been filled"). The nightly posting check reads the page and
// asks closedNote() whether it is one of those.
//
// Every sign here is tied to the spot where the posting itself would be (its heading or its body), never a word
// found anywhere on the page: cookie banners, footers and "similar jobs" lists say "expired" or "no longer" too, and
// a false "gone" closes a live role. Each sign was checked against a gone and a live posting on the same site.

const clean = (s: string) =>
  s
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&#39;|&#x27;|&rsquo;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();

type Sign = { name: string; host?: RegExp; find: (html: string) => string | null };

const signs: Sign[] = [
  {
    // SAP SuccessFactors career sites (jobs.esa.int, vacancy.klm.com, Capgemini, Barco, BMW, Volvo, Telefónica,
    // Dynatrace, Ferrari, Aker BP and more). A live posting's block is marked as a schema.org JobPosting and holds the
    // whole description; a gone one keeps the block, unmarked, with one line in bold. The line is the site's own and
    // in its own language, so the shape is the sign, not the words.
    name: "SuccessFactors",
    find: (html) => {
      const shell = html.match(/<div class="jobDisplayShell"[^>]*>/);
      // a live one carries itemtype="http://schema.org/JobPosting", a gone one no itemtype at all
      if (!shell || /itemtype=/.test(shell[0])) return null;
      const note = html.match(/<div class="job">\s*<p[^>]*>\s*<strong>([^<]{5,200})<\/strong>\s*<\/p>\s*<\/div>/);
      return note ? clean(note[1]) : null;
    },
  },
  {
    // Teamtailor (careers.huaweirc.ch, careers.nordicsemi.com): the job's heading stays, the text below it goes
    name: "Teamtailor",
    find: (html) => html.match(/<h2[^>]*>\s*(This position is no longer active)\s*<\/h2>/)?.[1] ?? null,
  },
  {
    // werkenbijachmea.nl: the job's heading is swapped for a banner
    name: "Achmea",
    host: /(^|\.)werkenbijachmea\.nl$/,
    find: (html) => {
      const h = html.match(/<h[12][^>]*>\s*(Helaas, iemand anders was je (?:nét|n&eacute;t|net) voor\.?)\s*<\/h[12]>/);
      return h ? clean(h[1]) : null;
    },
  },
  {
    // Oleeo (morganstanley.tal.net): the description stays, the apply button is swapped for this line
    name: "Oleeo",
    host: /\.tal\.net$/,
    find: (html) => {
      const s = html.match(/<strong>\s*(This (?:program|programme|vacancy|opportunity) is no longer active\.?)\s*<\/strong>/);
      return s ? clean(s[1]) : null;
    },
  },
  {
    // jobs.mercedes-benz.com sends a gone posting to a page with this heading
    name: "Mercedes-Benz",
    host: /(^|\.)mercedes-benz\.com$/,
    find: (html) => {
      const h = html.match(/<h1[^>]*>\s*(Die gew(?:ä|&auml;)hlte Stellenanzeige wurde nicht gefunden\.?)\s*<\/h1>/);
      return h ? clean(h[1]) : null;
    },
  },
];

/** Why a page that answered 200 is a gone posting (SuccessFactors page says "Sorry, this position has been filled."), or null. */
export function closedNote(html: string, url: string): string | null {
  let host = "";
  try {
    host = new URL(url).hostname;
  } catch {
    return null;
  }
  for (const s of signs) {
    if (s.host && !s.host.test(host)) continue;
    const note = s.find(html);
    if (note) return `${s.name} page says "${note}"`;
  }
  return null;
}
