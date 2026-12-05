/**
 * The board's action wiring (ticket 1002), shared by context so the tree, the cards, the position bar and the side
 * panel reach the selection, the current drag and the dialogs without threading props. Absent (a read-only render, the
 * 1001 markup tests) every action is off.
 */
import { createContext, useContext } from 'react'
import type { OpenParent } from './dialog-ctx'
import type { OrgBoardPerson, OrgLinePosition } from './wire'
import type { BoardDrag } from './drop-target'
import type { Selection, SelectionAction } from './selection'

/** The one dialog open on the board. */
export type BoardDialog =
  | { kind: 'move'; storeCodes: readonly string[]; patchId: string | null }
  | { kind: 'seat'; positionId: string; personId: string | null }
  | { kind: 'vacate' | 'open' | 'close' | 'rename' | 'merge' | 'reparent' | 'cover'; positionId: string }
  | { kind: 'person'; person?: OrgBoardPerson }
  | { kind: 'attach'; line: OrgLinePosition }
  /** Ticket 1041: open on a line, at its top (`parent` null) or under an OPX row. */
  | { kind: 'openIn'; lineCode: string; parent: (OpenParent & { nameEn: string; nameAr: string }) | null }
  | { kind: 'storeClass'; storeCode: string; storeName: string; current: string | null }

export interface BoardActions {
  readOnly: boolean
  selection: Selection
  select: (a: SelectionAction) => void
  /** The drag in flight (HTML5 `dragover` cannot read the payload, so it is held here). */
  drag: BoardDrag | null
  setDrag: (d: BoardDrag | null) => void
  open: (d: BoardDialog) => void
}

export const BoardActionsContext = createContext<BoardActions | null>(null)

export const useBoardActions = () => useContext(BoardActionsContext)
