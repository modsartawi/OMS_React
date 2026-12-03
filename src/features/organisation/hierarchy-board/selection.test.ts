import { describe, expect, it } from 'vitest'
import { dragPayload, EMPTY_SELECTION, moveStoresBody, selectionReducer, type Selection } from './selection'

// Ticket 1002 Proof: the selection tray carries a block move. Dragging a selected card carries the whole selection,
// an unselected one carries itself alone, and the drop opens ONE dialog whose body is ONE `OrgMoveStores` with every
// code.

const run = (...actions: Parameters<typeof selectionReducer>[1][]): Selection => actions.reduce(selectionReducer, EMPTY_SELECTION)

describe('SelectionTray_BlockMove_OneDialog', () => {
  it('clicking cards toggles them, in the order picked; Clear empties the tray', () => {
    const s = run({ type: 'toggle', storeCode: 'P102' }, { type: 'toggle', storeCode: 'P101' }, { type: 'toggle', storeCode: 'P201' })
    expect(s.storeCodes).toEqual(['P102', 'P101', 'P201'])
    expect(selectionReducer(s, { type: 'toggle', storeCode: 'P101' }).storeCodes).toEqual(['P102', 'P201'])
    expect(selectionReducer(s, { type: 'clear' }).storeCodes).toEqual([])
  })

  it('Select all takes every store given, adding to what is picked without doubles', () => {
    const s = run({ type: 'toggle', storeCode: 'P900' }, { type: 'selectAll', storeCodes: ['P101', 'P900', 'P102'] })
    expect(s.storeCodes).toEqual(['P900', 'P101', 'P102'])
  })

  it('dragging a selected card carries all N selected', () => {
    const s = run({ type: 'toggle', storeCode: 'P101' }, { type: 'toggle', storeCode: 'P102' }, { type: 'toggle', storeCode: 'P201' })
    expect(dragPayload(s, 'P102')).toEqual({ kind: 'stores', storeCodes: ['P101', 'P102', 'P201'] })
  })

  it('dragging an unselected card carries that one card only', () => {
    const s = run({ type: 'toggle', storeCode: 'P101' }, { type: 'toggle', storeCode: 'P102' })
    expect(dragPayload(s, 'P300')).toEqual({ kind: 'stores', storeCodes: ['P300'] })
  })

  it('the drop makes one OrgMoveStores body with every code, the patch, and the dialog date, note and reason', () => {
    const s = run({ type: 'toggle', storeCode: 'P101' }, { type: 'toggle', storeCode: 'P102' }, { type: 'toggle', storeCode: 'P201' })
    const body = moveStoresBody(dragPayload(s, 'P101'), 'p-malaz', { effectiveDate: '2026-12-01', note: null, reasonCode: 'REORG' })
    expect(body).toEqual({
      storeCodes: ['P101', 'P102', 'P201'],
      patchPositionId: 'p-malaz',
      effectiveDate: '2026-12-01',
      note: null,
      reasonCode: 'REORG',
    })
  })
})
