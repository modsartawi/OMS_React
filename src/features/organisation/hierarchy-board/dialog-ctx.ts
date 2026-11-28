/**
 * What every board action dialog reads from the board (ticket 1002), and the pure lookups they share. Pure.
 */
import { PATCH_LEVEL, type OrgBoardPosition, type OrgPersonView } from '@/core/organisation/board'
import { flatten, type BoardNode } from './board-tree'
import type { OrgBoardPerson } from './wire'

export interface DialogCtx {
  roots: readonly BoardNode[]
  /** The server's `board.readOnly` (manager mode: the cover dialog uses the `Covers/Mine*` doors). */
  readOnly: boolean
  /** The board's as-of day: every dialog's date starts on it. */
  defaultDate: string
  today: string
  /** The People list (`OrganisationWeb/People`), when loaded. */
  people: readonly OrgBoardPerson[] | undefined
}

/** The Operations levels, top first (`OPS_SUPERVISOR` = a patch). */
export const OPS_LEVELS = ['OPS_DIRECTOR', 'OPS_DISTRICT', 'OPS_SENIOR', PATCH_LEVEL] as const

/** The level a position opened under `levelCode` takes; null under a patch (or an unknown level). */
export function childLevel(levelCode: string): string | null {
  const i = (OPS_LEVELS as readonly string[]).indexOf(levelCode)
  return i >= 0 && i < OPS_LEVELS.length - 1 ? OPS_LEVELS[i + 1] : null
}

/** The first holder up the chain from a position (who acts when it falls vacant); null at the top. */
export function holderAbove(roots: readonly BoardNode[], positionId: string): OrgPersonView | null {
  const byId = new Map(flatten(roots).map((n) => [n.position.positionId, n.position]))
  let p: OrgBoardPosition | undefined = byId.get(positionId)
  while (p?.parentPositionId) {
    p = byId.get(p.parentPositionId)
    if (p && !p.vacant && p.holder) return p.holder
  }
  return null
}

/** Positions one level above `node` that are not already its parent: where it may move. */
export function parentChoices(roots: readonly BoardNode[], node: BoardNode): BoardNode[] {
  return flatten(roots).filter((n) => n.position.levelRank === node.position.levelRank - 1 && n.position.positionId !== node.position.parentPositionId)
}

/** The email the board carries for a person (as a holder, an acting person or a deputy); null when off the board. */
export function storedEmail(roots: readonly BoardNode[], personId: string): string | null {
  for (const { position: p } of flatten(roots)) {
    for (const view of [p.holder, p.acting, ...p.deputies.map((d) => d.deputy)])
      if (view?.personId === personId) return view.email
  }
  return null
}
