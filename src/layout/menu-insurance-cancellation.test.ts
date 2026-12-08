/**
 * oms 1060 (BackOffice spec 4960) — insurance invoice cancellation's leaves in the Insurance group: each on its own grant
 * of the one permissions answer, fails closed, and lit on its own pages.
 */
import { describe, expect, it } from 'vitest'
import { permissionsFromQuery, permissionsOf } from '@/core/permissions'
import { markedLeaf, MENU } from './menu-model'
import { INSURANCE_MENU } from './menu-insurance'
import { resolveMenu } from './useVisibleMenu'

const shown = (...screens: string[]) =>
  resolveMenu([INSURANCE_MENU], permissionsOf({ screens }))
    .items.flatMap((g) => g.items ?? [])
    .map((i) => i.routerLink)
    .filter((l) => l?.startsWith('/insurance/cancellation'))

describe('the cancellation leaves (oms 1060)', () => {
  it('🚩 a store user (raise) sees the store’s requests and the figures; never the team’s list or the reasons', () => {
    expect(shown('InsuranceCancellation:01')).toEqual(['/insurance/cancellation', '/insurance/cancellation/figures'])
  })

  it('🚩 the team (answer) sees its list and the figures; view all the store’s page and the figures', () => {
    expect(shown('InsuranceCancellation:02')).toEqual(['/insurance/cancellation/team', '/insurance/cancellation/figures'])
    expect(shown('InsuranceCancellation:03')).toEqual(['/insurance/cancellation', '/insurance/cancellation/figures'])
  })

  it('🚩 the reasons only with their own grant; nothing without a grant, pending or errored', () => {
    expect(shown('InsuranceCancellationReasons:02')).toEqual(['/insurance/cancellation/reasons'])
    expect(shown('InsuranceCancellation:06', 'Attachments:03:INSURANCE_CANCEL')).toEqual([])
    expect(shown()).toEqual([])
    for (const p of [
      permissionsFromQuery({ isPending: false, isError: true, data: undefined }),
      permissionsFromQuery({ isPending: true, isError: false, data: undefined }),
    ])
      expect(resolveMenu([INSURANCE_MENU], p).items).toEqual([])
  })

  it('each page lights its own leaf; a new request and one request light the store’s', () => {
    expect(markedLeaf(MENU, '/insurance/cancellation')?.labelKey).toBe('insurance-cancellation:menu.store')
    expect(markedLeaf(MENU, '/insurance/cancellation/new')?.labelKey).toBe('insurance-cancellation:menu.store')
    expect(markedLeaf(MENU, '/insurance/cancellation/requests/01J')?.labelKey).toBe('insurance-cancellation:menu.store')
    expect(markedLeaf(MENU, '/insurance/cancellation/team')?.labelKey).toBe('insurance-cancellation:menu.team')
    expect(markedLeaf(MENU, '/insurance/cancellation/figures')?.labelKey).toBe('insurance-cancellation:menu.figures')
    expect(markedLeaf(MENU, '/insurance/cancellation/reasons')?.labelKey).toBe('insurance-cancellation:menu.reasons')
  })
})
