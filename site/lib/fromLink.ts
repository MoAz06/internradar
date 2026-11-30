/** What a link passes to the page it opens, like the company in /share/#company=imc. It stands behind a #, because
 * search engines take every address with a ? for another page, and the site had almost 3,000 of those next to its
 * real pages. Links from before that, with a ?, still work. */
export function fromLink(key: string, at: { hash: string; search: string }): string | null {
  return new URLSearchParams(at.hash.slice(1)).get(key) ?? new URLSearchParams(at.search).get(key);
}
