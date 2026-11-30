/**
 * Reading a CSV the admin saved from Excel into rows of cells.
 *
 * Graduated to `core/` from `features/admin/ua-admin/bulk-create.ts` when a second feature needed it
 * (Authz bulk role changes): a pure move, not one line of behaviour changed.
 */

/**
 * RFC-4180 rows out of a CSV string: quoted fields, doubled quotes, commas and
 * line breaks inside quotes, CRLF or LF. A leading BOM is dropped, as is Excel's
 * `sep=,` hint line (our own export writes one). Blank lines are dropped.
 */
export function parseCsv(text: string): string[][] {
  // The hint line holds the separator itself, so it is cut before the comma could split it.
  const src = text.replace(/^\uFEFF/, '').replace(/^sep=.\r?\n/i, '')
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false

  const endCell = () => {
    row.push(cell)
    cell = ''
  }
  const endRow = () => {
    endCell()
    if (row.some((c) => c.trim() !== '')) rows.push(row)
    row = []
  }

  for (let i = 0; i < src.length; i++) {
    const ch = src[i]
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"'
          i++
        } else quoted = false
      } else cell += ch
    } else if (ch === '"') quoted = true
    else if (ch === ',') endCell()
    else if (ch === '\n') endRow()
    else if (ch === '\r') {
      if (src[i + 1] !== '\n') endRow()
    } else cell += ch
  }
  if (cell !== '' || row.length > 0) endRow()

  return rows
}
