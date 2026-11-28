/**
 * Ticket 4517 (BackOffice spec 4504 "The page": "the address names the state (promotion, scope, reading, baseline, picked
 * runs, length), so a link, a saved tile and the Copilot's link open the same figures"): every state the page can be in
 * is written into the address and read back unchanged — the open drill-down included.
 */
import { describe, expect, it } from 'vitest'
import {
  ppStateOf,
  PP_DRILLS,
  PP_WHERES,
  promotionPerformanceHref,
  withPpDrill,
  type PpState,
} from './promotion-performance-routes'

const back = (href: string): PpState => ppStateOf(new URLSearchParams(href.split('?')[1] ?? ''))

const base: PpState = { bonusBuy: 'BB0040', scope: 'this', against: [], allMeasures: false }

/** Every value of every part of the state, each on its own and all together. */
const states: PpState[] = [
  base,
  { ...base, number: 'PR-0007' },
  { ...base, number: 'PR-0007', scope: 'promotion_number' },
  { number: 'PR-0007', scope: 'promotion_number', against: [], allMeasures: false },
  { kind: 'bank_card', bonusBuy: 'ALRAJHI-NOV', scope: 'this', against: [], allMeasures: false },
  { ...base, lang: 'ar' },
  { ...base, lang: 'en' },
  { ...base, tab: 'uplift' },
  { ...base, tab: 'runs' },
  {
    ...base,
    tab: 'runs',
    against: [
      { kind: 'bonus_buy', key: 'BB0401', scope: 'this', from: '2026-01-05', to: '2026-01-14' },
      { kind: 'bonus_buy', key: 'PR-0003', scope: 'promotion_number' },
      { kind: 'web_promotion', key: '0511_PANADOL', scope: 'this' },
    ],
  },
  { ...base, length: 'first_n_days' },
  { ...base, length: 'whole' },
  { ...base, allMeasures: true },
  { ...base, baseline: 'last_year' },
  { ...base, baseline: 'month_before' },
  { ...base, baseline: 'custom', baselineFrom: '2026-09-01', baselineTo: '2026-09-14' },
  ...PP_DRILLS.filter((d) => d !== 'where').map((drill): PpState => ({ ...base, drill })),
  ...PP_WHERES.filter((w) => w !== 'store').map((where): PpState => ({ ...base, where })),
  {
    bonusBuy: 'BB0040',
    number: 'PR-0007',
    scope: 'promotion_number',
    lang: 'ar',
    tab: 'runs',
    against: [{ kind: 'bonus_buy', key: 'BB0401', scope: 'this', from: '2026-01-05', to: '2026-01-14' }],
    length: 'whole',
    allMeasures: true,
    baseline: 'custom',
    baselineFrom: '2026-09-01',
    baselineTo: '2026-09-14',
    drill: 'bonus_buys',
  },
]

describe('the promotion performance address (4517)', () => {
  it('address round-trips every state', () => {
    for (const state of states) expect(back(promotionPerformanceHref(state)), promotionPerformanceHref(state)).toEqual(state)
  })

  it('the defaults are not written: by store, on the where drill-down', () => {
    expect(promotionPerformanceHref({ ...base, drill: 'where', where: 'store' })).toBe('/analytics/promotions/performance?bb=BB0040')
    expect(back('/analytics/promotions/performance?bb=BB0040&dd=nonsense&by=planet')).toEqual(base)
  })

  it('a drill-down switch keeps everything else, and the where key lives only on its own drill-down', () => {
    const params = new URLSearchParams('bb=BB0040&rd=uplift&bl=last_year&lang=ar')
    const byRegion = withPpDrill(params, 'where', 'region')
    expect(byRegion.toString()).toBe('bb=BB0040&rd=uplift&bl=last_year&lang=ar&by=region')
    const items = withPpDrill(byRegion, 'item')
    expect(items.toString()).toBe('bb=BB0040&rd=uplift&bl=last_year&lang=ar&dd=item')
    expect(ppStateOf(items)).toMatchObject({ drill: 'item', baseline: 'last_year', tab: 'uplift', lang: 'ar' })
    expect(withPpDrill(items, 'where').toString()).toBe('bb=BB0040&rd=uplift&bl=last_year&lang=ar')
  })
})
