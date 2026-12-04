/**
 * Ticket 1013 (BackOffice spec 4695) — the POS group, after Mini POS / Returns and before Organisation, with its
 * Transactions leaf on `PosTransactionConsole:03` off the ONE permissions answer, failing closed. Read out of the REAL
 * `MENU` through the real `resolveMenu`.
 */
import { describe, expect, it } from 'vitest'
import { permissionsFromQuery, permissionsOf, type Permissions } from '@/core/permissions'
import { MENU, markedLeaf } from './menu-model'
import { resolveMenu } from './useVisibleMenu'

type Item = (typeof MENU)[number]

const leaves = (items: Item[]): Item[] => items.flatMap((i) => (i.items ? leaves(i.items) : [i]))
const visible = (p: Permissions) => leaves(resolveMenu(MENU, p).items).map((l) => l.labelKey)
const holding = (...screens: string[]) => permissionsOf({ screens })
const groupAt = (labelKey: string) => MENU.findIndex((g) => g.labelKey === labelKey)

const GROUP = 'pos-transactions:menu.group'
const LEAF = 'pos-transactions:menu.transactions'

describe('1013 — the POS group', () => {
  it('sits right after Returns (itself after Mini POS) and right before Organisation', () => {
    const at = groupAt(GROUP)
    expect(at).toBeGreaterThan(groupAt('mini-pos-assignments:menu.group'))
    expect(at).toBe(groupAt('parked-returns:menu.group') + 1)
    expect(MENU[at + 1]?.labelKey).toBe('hierarchy-board:menu.organisation')
  })

  it('holds Transactions at /pos/transactions, lit on the search and on a transaction', () => {
    expect(leaves([MENU[groupAt(GROUP)]]).map((l) => [l.labelKey, l.routerLink])).toEqual([[LEAF, '/pos/transactions']])
    expect(markedLeaf(MENU, '/pos/transactions')?.labelKey).toBe(LEAF)
    expect(markedLeaf(MENU, '/pos/transactions/01JEXAMPLE0000000000000000')?.labelKey).toBe(LEAF)
  })

  it('shows on PosTransactionConsole:03 alone — and nothing else in the whole menu does', () => {
    expect(visible(holding('PosTransactionConsole:03'))).toEqual([LEAF])
  })

  it('the raw command alone, and the neighbouring consoles’ grants, do not open it', () => {
    expect(visible(holding('PosTransactionConsole:06'))).toEqual([])
    expect(visible(holding('ActionSyncConsole:03', 'InsuranceInvoiceLookup:03', 'RetailInvoice:03', 'ParkedReturns:03'))).not.toContain(LEAF)
  })

  it('fails closed: hidden, with its group, without the key, while pending or on an error', () => {
    for (const p of [
      holding(),
      permissionsFromQuery({ isPending: true, isError: false, data: undefined }),
      permissionsFromQuery({ isPending: false, isError: true, data: undefined }),
    ]) {
      expect(visible(p)).not.toContain(LEAF)
      expect(resolveMenu(MENU, p).items.map((g) => g.labelKey)).not.toContain(GROUP)
    }
  })
})
