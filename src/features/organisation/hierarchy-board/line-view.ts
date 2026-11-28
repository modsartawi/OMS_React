/**
 * The other lines (OPX / Pro, BackOffice 4471), pure (ticket 1001): the switcher's choices, each line's positions as
 * indented rows, and the marks a line draws on the Operations tree (by OPS position).
 */
import type { OrgLineBoard, OrgLinePosition, OrgLineView } from './wire'

/** The Operations tree itself, beside the other lines' codes. */
export const OPS_LINE = 'OPS'

/** The switcher's choices: Operations first, then each line the server lists, in its order. */
export function lineChoices(board: OrgLineBoard | null | undefined): string[] {
  return [OPS_LINE, ...(board?.lines ?? []).map((l) => l.lineCode).filter((c) => c !== OPS_LINE)]
}

export interface LineRow {
  position: OrgLinePosition
  depth: number
}

/** A line's positions top-down, each with its depth; a position whose parent is not on the line becomes a root. */
export function lineRows(line: OrgLineView): LineRow[] {
  const ids = new Set(line.positions.map((p) => p.positionId))
  const byParent = new Map<string | null, OrgLinePosition[]>()
  for (const p of line.positions) {
    const parent = p.parentPositionId && ids.has(p.parentPositionId) ? p.parentPositionId : null
    byParent.set(parent, [...(byParent.get(parent) ?? []), p])
  }
  const order = (a: OrgLinePosition, b: OrgLinePosition) => a.levelRank - b.levelRank || a.nameEn.localeCompare(b.nameEn, 'en')
  const seen = new Set<string>()
  const walk = (parent: string | null, depth: number): LineRow[] =>
    (byParent.get(parent) ?? [])
      .filter((p) => !seen.has(p.positionId))
      .sort(order)
      .flatMap((p) => {
        seen.add(p.positionId)
        return [{ position: p, depth }, ...walk(p.positionId, depth + 1)]
      })
  return walk(null, 0)
}

/** The line codes that reach each OPS position (one mark per line, in first-seen order). */
export function marksByOpsPosition(board: OrgLineBoard | null | undefined): Map<string, string[]> {
  const marks = new Map<string, string[]>()
  for (const m of board?.marks ?? []) {
    const codes = marks.get(m.opsPositionId) ?? []
    if (!codes.includes(m.lineCode)) marks.set(m.opsPositionId, [...codes, m.lineCode])
  }
  return marks
}
