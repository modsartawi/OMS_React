/**
 * Where a board drag may land (ticket 1002, prototype 4408). Pure.
 *
 * - Store cards (one, or the selection) drop on a **patch** node only (`OPS_SUPERVISOR`, the level that holds cards):
 *   the Move dialog. A patch that already holds every dragged store is no target.
 * - A person drops on a position's **seat slot** only: a vacant seat → Seat, a filled one → Replace. The holder on
 *   their own seat is no change.
 * - Store drags and person drags never cross, and a read-only board (manager or viewer) accepts nothing.
 */
import type { OrgBoardPosition } from '@/core/organisation/board'
import type { BoardNode } from './board-tree'

export type BoardDrag = { kind: 'stores'; storeCodes: readonly string[] } | { kind: 'person'; personId: string }

export type DropTarget = { kind: 'node'; node: BoardNode } | { kind: 'seat'; position: OrgBoardPosition }

export type DropAction = 'move' | 'seat' | 'replace'

export function dropAction(drag: BoardDrag, target: DropTarget, readOnly: boolean): DropAction | null {
  if (readOnly) return null
  if (drag.kind === 'stores') {
    if (target.kind !== 'node' || !target.node.isPatch || drag.storeCodes.length === 0) return null
    const own = new Set(target.node.position.stores.map((s) => s.storeCode))
    return drag.storeCodes.every((c) => own.has(c)) ? null : 'move'
  }
  if (target.kind !== 'seat') return null
  const p = target.position
  if (p.vacant || !p.holder) return 'seat'
  return p.holder.personId === drag.personId ? null : 'replace'
}

export const canDrop = (drag: BoardDrag, target: DropTarget, readOnly: boolean) => dropAction(drag, target, readOnly) !== null
