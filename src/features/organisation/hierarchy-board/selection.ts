/**
 * The selection tray and the store drag (ticket 1002, prototype 4408). Pure.
 *
 * Clicking a card toggles it (the editor); Select all takes every store of the focused position; Clear, a commit or
 * a change of board empties it. Dragging a **selected** card carries the whole selection; an unselected card is
 * carried alone. The drop opens ONE Move dialog, whose body is ONE `OrgMoveStores` with every code.
 */
import type { BoardDrag } from './drop-target'
import type { OrgDated, OrgMoveStores } from './wire'

export interface Selection {
  /** In the order picked. */
  storeCodes: readonly string[]
}

export const EMPTY_SELECTION: Selection = { storeCodes: [] }

export type SelectionAction =
  | { type: 'toggle'; storeCode: string }
  | { type: 'selectAll'; storeCodes: readonly string[] }
  | { type: 'clear' }

export type StoreDrag = Extract<BoardDrag, { kind: 'stores' }>

export function selectionReducer(s: Selection, a: SelectionAction): Selection {
  switch (a.type) {
    case 'toggle':
      return s.storeCodes.includes(a.storeCode)
        ? { storeCodes: s.storeCodes.filter((c) => c !== a.storeCode) }
        : { storeCodes: [...s.storeCodes, a.storeCode] }
    case 'selectAll': {
      const added = a.storeCodes.filter((c, i, all) => !s.storeCodes.includes(c) && all.indexOf(c) === i)
      return { storeCodes: [...s.storeCodes, ...added] }
    }
    case 'clear':
      return EMPTY_SELECTION
  }
}

/** What dragging `storeCode` carries: the whole selection when it is selected, else that card alone. */
export function dragPayload(s: Selection, storeCode: string): StoreDrag {
  return { kind: 'stores', storeCodes: s.storeCodes.includes(storeCode) ? [...s.storeCodes] : [storeCode] }
}

/** The one block-move body for a drop on `patchPositionId`. */
export function moveStoresBody(drag: StoreDrag, patchPositionId: string, dated: OrgDated): OrgMoveStores {
  return { storeCodes: [...drag.storeCodes], patchPositionId, ...dated }
}
