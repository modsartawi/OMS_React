// Reading every page of a paged list (oms 1035 review). Pure: no React, no `api`.

/** The most lines a page reads before it stops and says "first N of M": 20 server pages of 1000. */
export const READ_CAP = 20_000

/**
 * Every line of a paged read, page by page: until the server's total is read, a page comes back short, or `cap` lines are
 * in hand. `total` is always the server's, so a page can say "first N of M" when the cap stopped it.
 */
export async function readAll<T>(
  fetch: (page: number, pageSize: number) => Promise<{ total: number; lines: T[] }>,
  pageSize: number,
  cap: number,
): Promise<{ total: number; lines: T[] }> {
  const lines: T[] = []
  let total = 0
  for (let page = 1; lines.length < cap; page++) {
    const answer = await fetch(page, pageSize)
    total = answer.total
    lines.push(...answer.lines)
    if (answer.lines.length < pageSize || lines.length >= total) break
  }
  return { total, lines: lines.slice(0, cap) }
}
