/**
 * oms 1056 (BackOffice spec 4922, ticket 4931): a person's verdict on a promotion - who may give one, what may be sent,
 * the body sent, and the list after a new one is given.
 */
import { describe, expect, it } from 'vitest'
import { ApiError } from '@/core/api'
import type { PromotionFound, PromotionPersonVerdict, PromotionVerdictReason } from '@/core/models/promotion-performance'
import type { Permissions } from '@/core/permissions'
import type { PpState } from '@/core/promotion-performance-routes'
import { canGiveVerdict, isVerdictSwitchedOff, VERDICT_GRANT, verdictBodyOf, verdictProblem, withGiven } from './verdicts'

const permissionsOf = (keys: string[]): Permissions =>
  ({ settled: true, has: (k: string) => keys.includes(k), extras: {} }) as unknown as Permissions

const REASONS: PromotionVerdictReason[] = [
  { code: 'SUPPLIER_FUNDS', family: 'BUSINESS_KNOWS_BETTER', nameEn: 'The supplier funds it', nameAr: 'المورّد يموّله', needsNote: false },
  { code: 'OTHER', family: 'OTHER', nameEn: 'Other (note required)', nameAr: 'سبب آخر (الملاحظة مطلوبة)', needsNote: true },
]

const BB: PromotionFound = {
  kind: 'bonus_buy',
  scope: 'this',
  key: 'BB0040',
  name: 'Panadol buy 1 get 1',
  promotionNumber: 'PR-0007',
  validFrom: '2026-10-01',
  validTo: '2026-10-31',
  running: false,
  bonusBuys: 1,
  type: 'buy_x_get_y_free',
  typeEn: 'Buy X get Y free',
  typeAr: 'اشترِ واحصل مجاناً',
  ruleLabelEn: '1+1',
  ruleLabelAr: '1+1',
  match: 'exact',
}

const verdict = (id: string, over: Partial<PromotionPersonVerdict> = {}): PromotionPersonVerdict =>
  ({ verdictId: id, verdict: 'keep', current: true, givenAt: '2026-12-01 10:00:00', ...over }) as PromotionPersonVerdict

describe('who may give a verdict', () => {
  it('the business decisions verdict grant (02), nothing else', () => {
    expect(VERDICT_GRANT).toBe('BusinessDecisions:02')
    expect(canGiveVerdict(permissionsOf(['BusinessDecisions:02']))).toBe(true)
    expect(canGiveVerdict(permissionsOf(['Analytics:03', 'PriceWatch:06']))).toBe(false)
  })

  it('a bare 404 with no code is the server switched off; a refusal with a code is not', () => {
    expect(isVerdictSwitchedOff(new ApiError('business', 'Not found', 404))).toBe(true)
    expect(isVerdictSwitchedOff(new ApiError('business', 'No', 400, [{ errorCode: 'BD-GRANT', errorMessage: 'No' }] as never))).toBe(false)
    expect(isVerdictSwitchedOff(new Error('x'))).toBe(false)
  })
})

describe('what may be sent', () => {
  it('needs a verdict and a reason from the list', () => {
    expect(verdictProblem({ verdict: '', reason: 'SUPPLIER_FUNDS', note: '' }, REASONS)).toBe('verdict')
    expect(verdictProblem({ verdict: 'keep', reason: '', note: '' }, REASONS)).toBe('reason')
    expect(verdictProblem({ verdict: 'keep', reason: 'RETIRED', note: '' }, REASONS)).toBe('reason')
    expect(verdictProblem({ verdict: 'keep', reason: 'SUPPLIER_FUNDS', note: '' }, REASONS)).toBeNull()
  })

  it("'Other' cannot be saved without a note; blanks are no note", () => {
    expect(verdictProblem({ verdict: 'drop', reason: 'OTHER', note: '' }, REASONS)).toBe('note')
    expect(verdictProblem({ verdict: 'drop', reason: 'OTHER', note: '   ' }, REASONS)).toBe('note')
    expect(verdictProblem({ verdict: 'drop', reason: 'OTHER', note: 'Stock runs out' }, REASONS)).toBeNull()
  })

  it('a note past 500 characters is refused before sending', () => {
    expect(verdictProblem({ verdict: 'review', reason: 'SUPPLIER_FUNDS', note: 'x'.repeat(501) }, REASONS)).toBe('noteTooLong')
    expect(verdictProblem({ verdict: 'review', reason: 'SUPPLIER_FUNDS', note: 'x'.repeat(500) }, REASONS)).toBeNull()
  })
})

describe('the body sent', () => {
  const state = (over: Partial<PpState> = {}): PpState => ({ scope: 'this', bonusBuy: 'BB0040', ...over }) as PpState

  it('names the promotion as the page reads it, with the trimmed note', () => {
    expect(verdictBodyOf(BB, state(), { verdict: 'keep', reason: 'SUPPLIER_FUNDS', note: '  funded  ' })).toEqual({
      kind: 'bonus_buy',
      key: 'BB0040',
      scope: 'this',
      from: '2026-10-01',
      to: '2026-10-31',
      verdict: 'keep',
      reason: 'SUPPLIER_FUNDS',
      note: 'funded',
    })
  })

  it("carries the page's baseline, a custom one with its days", () => {
    const body = verdictBodyOf(BB, state({ baseline: 'custom', baselineFrom: '2026-08-01', baselineTo: '2026-08-31' }), {
      verdict: 'review',
      reason: 'OTHER',
      note: 'why',
    })
    expect(body).toMatchObject({ baseline: 'custom', baselineFrom: '2026-08-01', baselineTo: '2026-08-31' })
    expect(verdictBodyOf(BB, state({ baseline: 'last_year' }), { verdict: 'keep', reason: 'SUPPLIER_FUNDS', note: '' })).toMatchObject({
      baseline: 'last_year',
    })
  })
})

describe('a new verdict', () => {
  it('replaces the one shown, and the earlier one stays in the list below it', () => {
    const earlier = [verdict('V2'), verdict('V1', { current: false })]
    const after = withGiven(earlier, verdict('V3', { verdict: 'drop' }))
    expect(after.map((v) => [v.verdictId, v.current])).toEqual([
      ['V3', true],
      ['V2', false],
      ['V1', false],
    ])
    expect(earlier[0].current).toBe(true)
  })

  it('starts the list when none was read yet, and never lists the same verdict twice', () => {
    expect(withGiven(undefined, verdict('V1')).map((v) => v.verdictId)).toEqual(['V1'])
    expect(withGiven([verdict('V1')], verdict('V1')).map((v) => v.verdictId)).toEqual(['V1'])
  })
})
