/**
 * Ticket 1012 (BackOffice spec 4649) — the Insurance group's Insurance invoices leaf reads `InsuranceInvoiceLookup:03` off
 * the ONE permissions answer, failing closed. Read out of the REAL `MENU` through the real `resolveMenu`.
 */
import { describe, expect, it } from 'vitest'
import { permissionsFromQuery, permissionsOf, type Permissions } from '@/core/permissions'
import { MENU, markedLeaf } from './menu-model'
import { resolveMenu } from './useVisibleMenu'

type Item = (typeof MENU)[number]

const leaves = (items: Item[]): Item[] => items.flatMap((i) => (i.items ? leaves(i.items) : [i]))
const visible = (p: Permissions) => leaves(resolveMenu(MENU, p).items).map((l) => l.labelKey)
const holding = (...screens: string[]) => permissionsOf({ screens })

const GROUP = 'insurance-patterns:menu.group'
const LEAF = 'insurance-invoices:menu.invoices'

describe('1012 — the Insurance invoices leaf', () => {
  it('sits in the Insurance group at /insurance/invoices, and lights there', () => {
    const group = MENU.find((g) => g.labelKey === GROUP)
    expect(leaves([group!]).filter((l) => l.labelKey === LEAF).map((l) => l.routerLink)).toEqual(['/insurance/invoices'])
    expect(markedLeaf(MENU, '/insurance/invoices')?.labelKey).toBe(LEAF)
  })

  it('shows on InsuranceInvoiceLookup:03 alone — and nothing else in the whole menu does', () => {
    expect(visible(holding('InsuranceInvoiceLookup:03'))).toEqual([LEAF])
  })

  it('the neighbouring insurance and Nphies grants do not open it', () => {
    expect(visible(holding('InsuranceReferralSupport:03', 'CareConnectSupport:03', 'Nphies:03', 'NphiesUndispense:03', 'OmsInsuranceView:03'))).not.toContain(LEAF)
  })

  it('fails closed: hidden without the key, while pending or on an error', () => {
    for (const p of [
      holding(),
      permissionsFromQuery({ isPending: true, isError: false, data: undefined }),
      permissionsFromQuery({ isPending: false, isError: true, data: undefined }),
    ])
      expect(visible(p)).toEqual([])
  })
})
