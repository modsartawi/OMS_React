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

/**
 * Each line's levels, top first (ticket 1041), as BackOffice's `OrgLevel` seed ranks them. Pro has one level: every Pro
 * supervisor is a top position.
 */
export const LINE_LEVELS: Readonly<Record<string, readonly string[]>> = {
  OPS: OPS_LEVELS,
  OPX: ['OPX_REGIONAL', 'OPX_SENIOR', 'OPX_SUPERVISOR'],
  PRO: ['PRO_SUPERVISOR'],
}

/** The level a line's top position opens at (rank 1, no parent); null for a line the board does not know. */
export function lineTopLevel(lineCode: string): string | null {
  return LINE_LEVELS[lineCode]?.[0] ?? null
}

/** The level a position opened under `levelCode` takes, on any line; null under a line's last level. */
export function lineChildLevel(levelCode: string): string | null {
  for (const levels of Object.values(LINE_LEVELS)) {
    const i = levels.indexOf(levelCode)
    if (i >= 0) return i < levels.length - 1 ? levels[i + 1] : null
  }
  return null
}

/** Where a position opens: under this parent, or at the top of its line when there is none. */
export interface OpenParent {
  positionId: string
  levelCode: string
}

/**
 * The `OrganisationWeb/Positions` body (ticket 1041): at the top, the line's rank-1 level and no parent; under a parent,
 * the level below it. Null when nothing can open there (under a line's last level).
 */
export function openInLineBody<D extends object>(
  lineCode: string,
  parent: OpenParent | null,
  names: { nameEn: string; nameAr: string },
  personId: string,
  dated: D,
) {
  const levelCode = parent ? lineChildLevel(parent.levelCode) : lineTopLevel(lineCode)
  if (!levelCode) return null
  return {
    levelCode,
    parentPositionId: parent?.positionId ?? null,
    nameEn: names.nameEn.trim(),
    nameAr: names.nameAr.trim(),
    personId: personId || null,
    ...dated,
  }
}

/**
 * BackOffice's BusinessMonitor seed (4481) runs only on an empty organisation. While the Operations tree is empty, a
 * position opened by hand ends that, so the open dialog says so.
 */
export function seedStillPossible(roots: readonly BoardNode[]): boolean {
  return roots.length === 0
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
