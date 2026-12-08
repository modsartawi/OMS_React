/**
 * The Analytics nav group (spec 766 §F, ticket 767), read out of the REAL `MENU`: every leaf behind `Analytics:03`
 * (`canViewAnalytics`) off the ONE permissions answer (oms 914) — the predicate the pages' gate reads — failing closed.
 * My schedules (886) also waits for its door to offer it.
 */
import { describe, expect, it } from 'vitest'
import { MY_SCHEDULES_PATH } from '@/core/analytics-routes'
import { permissionsFromQuery, permissionsOf, type Permissions } from '@/core/permissions'
import { MY_SCHEDULES_OFFERED_KEY } from '@/features/analytics/boards/access'
import { MENU, markedLeaf, type ShellMenuItem } from './menu-model'
import { isGated, resolveMenu } from './useVisibleMenu'

const group = MENU.find((g) => g.labelKey === 'boards:menu.analytics')
const leaves = (items: ShellMenuItem[]): ShellMenuItem[] => items.flatMap((i) => (i.items ? leaves(i.items) : [i]))
/** The group's leaves before 4509's Promotions sub-group (which its own tests below read), without 1042's Range sub-group (its own test, `cluster-alerts.test.ts`) 1057's Decisions leaf (its own test, `decisions/page.test.ts`) and 1059's Shoppers leaf (its own test, `menu-shoppers.test.ts`). */
const ownLeaves = () =>
  leaves([group!]).filter(
    (l) => !l.labelKey.startsWith('promotion-performance:') && l.labelKey !== 'command-center:menu.clusterAlerts' && !l.labelKey.startsWith('decisions:') && !l.labelKey.startsWith('shoppers:'),
  )
const holding = (...screens: string[]) => permissionsOf({ screens })
const shown = (p: Permissions, offered = true) => resolveMenu([group!], p, () => offered).items.length > 0

describe('the Analytics nav group', () => {
  it('menu lists nine library leaves (951: Help last) behind a grant, then My schedules behind its door, then the command center, its supply room and My categories', () => {
    expect(MENU.filter((g) => g.labelKey === 'boards:menu.analytics')).toHaveLength(1)
    const library = ownLeaves().slice(0, -5)
    expect(library.map((l) => l.routerLink)).toEqual([
      '/analytics',
      '/analytics/boards',
      '/analytics/views',
      '/analytics/reports',
      '/analytics/shared',
      '/analytics/certified',
      '/analytics/catalog',
      '/analytics/deleted',
      '/analytics/help',
    ])
    expect(new Set(library.map((l) => l.labelKey)).size).toBe(9)
    for (const leaf of library) expect(isGated(leaf)).toBe(true)
    const mine = ownLeaves().at(-5)!
    expect([mine.labelKey, mine.routerLink, mine.offered?.queryKey]).toEqual([
      'boards:menu.mySchedules',
      MY_SCHEDULES_PATH,
      MY_SCHEDULES_OFFERED_KEY,
    ])
    expect(isGated(mine)).toBe(true)
    // 946: the Retail Command Center, before the price command center (which stays last).
    const cc = ownLeaves().at(-4)!
    expect([cc.labelKey, cc.routerLink]).toEqual(['command-center:menu.commandCenter', '/analytics/command-center'])
    expect(isGated(cc)).toBe(true)
    // 1044: the command center's supply room, right after it, on the same predicate.
    const supply = ownLeaves().at(-3)!
    expect([supply.labelKey, supply.routerLink]).toEqual(['command-center:menu.supply', '/analytics/command-center/supply'])
    expect(isGated(supply)).toBe(true)
    // 1046: a category manager's page, after the supply room, on the same predicate.
    const myCategories = ownLeaves().at(-2)!
    expect([myCategories.labelKey, myCategories.routerLink]).toEqual(['command-center:menu.myCategories', '/analytics/command-center/my-categories'])
    expect(isGated(myCategories)).toBe(true)
  })

  it('934: the price command center comes last, on its own PriceWatch grant — a PriceWatch-only user sees the group', () => {
    const pcc = ownLeaves().at(-1)!
    expect([pcc.labelKey, pcc.routerLink]).toEqual(['price-command-center:menu.priceCommandCenter', '/analytics/price-command-center'])
    const links = (p: Permissions) => leaves(resolveMenu([group!], p).items).map((l) => l.routerLink)
    expect(links(holding('PriceWatch:03'))).toEqual(['/analytics/help', '/analytics/price-command-center'])
    expect(links(holding('Analytics:03'))).not.toContain('/analytics/price-command-center')
    expect(links(holding('PriceWatch:06'))).toEqual([])
  })

  it('886 review: the menu holds My schedules when it is offered, and not otherwise', () => {
    const links = (offered: boolean) =>
      leaves(resolveMenu([group!], holding('Analytics:03'), () => offered).items).map((l) => l.routerLink)
    expect(links(true)).toContain(MY_SCHEDULES_PATH)
    expect(links(true)).toHaveLength(10)
    expect(links(false)).not.toContain(MY_SCHEDULES_PATH)
    expect(links(false)).toHaveLength(9)
    // Not told at all (the default) is not offered.
    expect(leaves(resolveMenu([group!], holding('Analytics:03')).items).map((l) => l.routerLink)).not.toContain(MY_SCHEDULES_PATH)
  })

  it('951: Help shows wherever the Analytics menu shows — a library reader or a PriceWatch-only reader — and lights on an article', () => {
    const help = leaves([group!]).find((l) => l.routerLink === '/analytics/help')!
    expect(help.labelKey).toBe('boards:menu.help')
    const links = (p: Permissions) => leaves(resolveMenu([group!], p).items).map((l) => l.routerLink)
    expect(links(holding('Analytics:03'))).toContain('/analytics/help')
    expect(links(holding('PriceWatch:03'))).toContain('/analytics/help')
    expect(links(holding('Copilot:01'))).toEqual([])
    expect(markedLeaf(MENU, '/analytics/help/boards')).toBe(help)
  })

  it('an offered My schedules still needs the view grant', () => {
    expect(shown(holding())).toBe(false)
  })

  it('shows on Analytics:03; the other analytics keys without it (half-grant), a near-miss, errored or pending hide it', () => {
    expect(shown(holding('Analytics:03'))).toBe(true)
    expect(shown(holding('Analytics:02', 'Analytics:06', 'Analytics:07'))).toBe(false)
    expect(shown(holding('Analytics:02'))).toBe(false)
    expect(shown(holding('Analytics:07'))).toBe(false)
    expect(shown(holding('Copilot:01'))).toBe(false)
    expect(shown(permissionsFromQuery({ isPending: false, isError: true, data: undefined }))).toBe(false)
    expect(shown(permissionsFromQuery({ isPending: true, isError: false, data: undefined }))).toBe(false)
  })

  it('each leaf lights only itself; an item page keeps the group lit on Home', () => {
    // 4509: a greyed place has no page, so it lights nothing.
    for (const leaf of leaves([group!]).filter((l) => !l.greyed)) expect(markedLeaf(MENU, leaf.routerLink!)).toBe(leaf)
    for (const item of ['/analytics/view/v-1', '/analytics/board/b-1', '/analytics/report/r-1/edit', '/analytics/new'])
      expect(markedLeaf(MENU, item)?.routerLink).toBe('/analytics')
  })
})
