/**
 * oms 1042 (BackOffice spec 4756): the category manager's list of cluster alerts — the tiles, the five tabs, one card per
 * category, the broken-step note, the accepted moves' workbook and the mine | all switch. Rendered as static markup with
 * the permissions answer and the server's answers (the shipped shapes, `__fixtures__/cluster-alerts.ts`) seeded in the
 * query cache.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import '@/core/i18n'
import { ApiError } from '@/core/api'
import { CC_ROUTES, CLUSTER_ALERTS_PATH, clusterAlertsHref } from '@/core/command-center-routes'
import { PERMISSIONS_KEY, permissionsOf, type PermissionsAnswer } from '@/core/permissions'
import { ANALYTICS_MENU } from '@/layout/menu-analytics'
import { markedLeaf, MENU } from '@/layout/menu-model'
import { resolveMenu } from '@/layout/useVisibleMenu'
import en from '@/locales/en/command-center.json'
import ar from '@/locales/ar/command-center.json'
import { canOpenClusterAlerts } from './cluster-alerts-access'
import { CLUSTER_ALERT_KEYS, clusterAlertsApi } from './cluster-alerts-api'
import ClusterAlertsPage from './ClusterAlertsPage'
import {
  acceptedFixture,
  dismissedFixture,
  listFixture,
  measuredFixture,
  mineFixture,
  NOT_MEASURABLE,
  STEP_REASON,
  unownedFixture,
} from './__fixtures__/cluster-alerts'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), blob: vi.fn() }))
vi.mock('@/core/api', async (actual) => ({ ...(await actual<typeof import('@/core/api')>()), api }))

afterEach(() => {
  api.get.mockReset()
  api.blob.mockReset()
})

const extras = (commandCenterOn = true) => ({
  fileServerReady: false,
  notificationCenterOn: false,
  commandCenterOn,
  nphiesContractVersion: '1.3',
  canManageRoles: false,
  canManageUsers: false,
})
const answer = (screens: string[], on = true): PermissionsAnswer => ({ screens, extras: extras(on), version: 'v' })

type Seed = (c: QueryClient) => void

/** Every read answered as the fixtures say, unless a test seeds its own. */
const everything: Seed = (c) => {
  c.setQueryData(CLUSTER_ALERT_KEYS.list, listFixture())
  c.setQueryData(CLUSTER_ALERT_KEYS.mine(false), mineFixture())
  c.setQueryData(CLUSTER_ALERT_KEYS.mine(true), mineFixture({ scope: 'all', canDecideAll: true }))
  c.setQueryData(CLUSTER_ALERT_KEYS.unowned, unownedFixture())
  c.setQueryData(CLUSTER_ALERT_KEYS.accepted, acceptedFixture())
  c.setQueryData(CLUSTER_ALERT_KEYS.measured, measuredFixture())
  c.setQueryData(CLUSTER_ALERT_KEYS.dismissed, dismissedFixture())
}

/** Seeds a query as failed with `error`, as a refused read leaves it. */
function failed(c: QueryClient, queryKey: readonly unknown[], error: Error) {
  c.getQueryCache().build(c, { queryKey }).setState({ status: 'error', error, errorUpdatedAt: 1, fetchStatus: 'idle' })
}

const draw = ({ url = CLUSTER_ALERTS_PATH, screens = ['ClusterAlerts:03'], on = true, seed = everything }: { url?: string; screens?: string[]; on?: boolean; seed?: Seed } = {}) => {
  const client = new QueryClient({ defaultOptions: { queries: { retryOnMount: false } } })
  client.setQueryData(PERMISSIONS_KEY, answer(screens, on))
  seed(client)
  return renderToStaticMarkup(
    createElement(QueryClientProvider, { client }, createElement(MemoryRouter, { initialEntries: [url] }, createElement(ClusterAlertsPage))),
  )
}

/** The markup of one category card. */
const cardOf = (html: string, category: string): string => {
  const at = html.indexOf(`data-cc-alert-category="${category}"`)
  expect(at, category).toBeGreaterThan(-1)
  const next = html.indexOf('data-cc-alert-category="', at + 1)
  return html.slice(at, next === -1 ? undefined : next)
}

/** The effect-on-supply cell of a store's row. */
const effectOf = (html: string, store: string): string => {
  const at = html.indexOf(`data-cc-alert-row="${store}"`)
  expect(at, store).toBeGreaterThan(-1)
  const cell = html.indexOf('data-cc-alert-effect', at)
  return html.slice(cell, html.indexOf('</td>', cell))
}

const tile = (html: string, key: string): string => {
  const at = html.indexOf(`data-cc-tile="${key}"`)
  expect(at, key).toBeGreaterThan(-1)
  return html.slice(at, html.indexOf('</div>', at))
}

describe('cluster alerts — the category manager list', () => {
  it('the page and its menu entry are hidden without the view grant', () => {
    // The Range group in the command center holds one leaf, on the page gate's own predicate.
    const range = ANALYTICS_MENU.items?.find((i) => i.labelKey === 'command-center:menu.range')
    expect(range?.items?.map((i) => [i.labelKey, i.routerLink, i.requires])).toEqual([
      ['command-center:menu.clusterAlerts', CLUSTER_ALERTS_PATH, canOpenClusterAlerts],
    ])
    const offers = (screens: string[], on = true) =>
      resolveMenu([ANALYTICS_MENU], permissionsOf({ screens, extras: extras(on) }))
        .items.flatMap((g) => g.items ?? [])
        .some((i) => i.routerLink === CLUSTER_ALERTS_PATH)
    expect(offers(['ClusterAlerts:03'])).toBe(true)
    expect(offers(['Analytics:03', 'ClusterAlerts:06', 'ClusterAlerts:02'])).toBe(false)
    expect(offers(['ClusterAlerts:03'], false)).toBe(false)
    // Its own leaf lights on its page, not the command center home's.
    expect(markedLeaf(MENU, CLUSTER_ALERTS_PATH)?.routerLink).toBe(CLUSTER_ALERTS_PATH)
    expect(markedLeaf(MENU, '/analytics/command-center')?.routerLink).toBe('/analytics/command-center')

    // The page: the denial without the grant (even holding the analytics one), nothing of the list.
    const denied = draw({ screens: ['Analytics:03', 'ClusterAlerts:06'] })
    expect(denied).toContain(en.clusterAlerts.access.deniedTitle)
    expect(denied).not.toContain('data-cc-alert-category')
    expect(denied).not.toContain('data-cc-tile')
    // The command center not offered: the app's not-found (the redirect home), nothing drawn.
    expect(draw({ on: false })).toBe('')
    // The route the router registers.
    expect(CC_ROUTES.clusterAlerts).toBe('analytics/command-center/cluster-alerts')
  })

  it('with the cluster alerts switch off the page says so and draws no table', () => {
    // The routes are absent while ClusterAlerts (or ClusterFit) is off: the framework's bare 404.
    const off = new ApiError('unknown', 'Unexpected API error (HTTP 404)', 404)
    const html = draw({ seed: (c) => { everything(c); failed(c, CLUSTER_ALERT_KEYS.list, off) } })
    expect(html).toContain('data-cc-alerts-off')
    expect(html).toContain(en.clusterAlerts.off)
    expect(html).not.toContain('<table')
    expect(html).not.toContain('data-cc-tile')
    expect(html).not.toContain('HTTP 404')
  })

  it('the open tab: tiles, one card per category, the store rows, their effect on supply and the broken-step note', () => {
    const html = draw()
    // Tiles: open in my categories, the worth of the moves up a year, the stock the moves down free (the rows' own
    // effect: P210's SAR 4,300), accepted waiting (1 overdue), broken steps.
    expect(tile(html, 'open')).toContain('>2<')
    expect(tile(html, 'upWorth')).toContain('SAR 48,000')
    expect(tile(html, 'downStock')).toContain('SAR 4,300')
    expect(tile(html, 'accepted')).toContain('>2<')
    expect(tile(html, 'brokenSteps')).toContain('>1<')

    const diapers = cardOf(html, 'C0101')
    expect(diapers).toContain('Baby diapers')
    expect(diapers).toContain('<bdi dir="ltr">P166</bdi>')
    expect(diapers).toContain('Olaya 3')
    expect(diapers).toContain('<bdi dir="ltr">2 → 3</bdi>')
    // 1043: the move opens the alert's own page, in the page language.
    expect(diapers).toMatch(/href="\/analytics\/command-center\/cluster-alerts\/[^"?]+\?lang=en"/)
    expect(diapers).toContain(en.clusterAlerts.direction.up)
    expect(diapers).toContain('Sold above cluster 2 on 52 of the last 56 nights: move to cluster 3.')
    expect(diapers).toContain('SAR 48,000')
    expect(diapers).toContain('>7<')
    // The row's effect on supply: the items joining and the first order at cost, each an estimate.
    const effect = effectOf(diapers, 'P166')
    expect(effect).toContain('37')
    expect(effect).toContain('SAR 18,420')
    expect(effect).toContain(en.clusterAlerts.effect.estimate)
    // The broken step comes with the category (Mine's own brokenSteps); the card leads with "repair the ladder first".
    expect(diapers.match(/data-cc-alert-row=/g)).toHaveLength(1)
    expect(diapers).toContain('data-cc-broken-step')
    expect(diapers).toContain(en.clusterAlerts.repairFirst)
    expect(diapers).toContain(STEP_REASON.en.replace("'", '&#x27;'))
    expect(diapers.indexOf('data-cc-broken-step')).toBeLessThan(diapers.indexOf('<table'))

    const cosmetics = cardOf(html, 'C0202')
    expect(cosmetics).toContain(en.clusterAlerts.direction.down)
    expect(cosmetics).not.toContain('data-cc-broken-step')
    expect(effectOf(cosmetics, 'P210')).toContain('12')
    expect(effectOf(cosmetics, 'P210')).toContain('SAR 4,300')
    // The workbook of accepted moves is offered.
    expect(html).toContain('data-cc-export')
    expect(html).toContain(en.clusterAlerts.download)
  })

  it('the broken steps are read from the category Mine sends, not from the list route', () => {
    const noListSteps = listFixture()
    for (const c of noListSteps.categories) c.brokenSteps = []
    const html = draw({ seed: (c) => { everything(c); c.setQueryData(CLUSTER_ALERT_KEYS.list, noListSteps) } })
    expect(cardOf(html, 'C0101')).toContain('data-cc-broken-step')
    // A category holding only a broken step still has its card and its note, and no table of stores.
    const onlyStep = mineFixture()
    onlyStep.categories[0].alerts = []
    const step = cardOf(draw({ seed: (c) => { everything(c); c.setQueryData(CLUSTER_ALERT_KEYS.mine(false), onlyStep) } }), 'C0101')
    expect(step).toContain('data-cc-broken-step')
    expect(step).not.toContain('data-cc-alert-row=')
  })

  it('an effect the night did not compute reads "not known", never 0, and the stock tile says how many it lacks', () => {
    const unowned = cardOf(draw({ url: `${CLUSTER_ALERTS_PATH}?tab=unowned` }), 'C0303')
    const p400 = effectOf(unowned, 'P400')
    expect(p400).toContain(en.clusterAlerts.notKnown)
    expect(p400).not.toMatch(/SAR 0\b|>0</)

    // A move down whose effect is not known: the tile adds the known ones and names the rest.
    const lacking = mineFixture()
    lacking.categories[1].alerts.push({ ...lacking.categories[1].alerts[0], alertId: 'X', store: 'P211', effect: null })
    const html = draw({ seed: (c) => { everything(c); c.setQueryData(CLUSTER_ALERT_KEYS.mine(false), lacking) } })
    expect(tile(html, 'downStock')).toContain('SAR 4,300')
    expect(tile(html, 'downStock')).toContain(en.clusterAlerts.notKnownCount.replace('{{n}}', '⁨1⁩'))
    // Every move down not known: the tile is "not known", not SAR 0.
    const none = mineFixture()
    none.categories[1].alerts[0] = { ...none.categories[1].alerts[0], effect: null }
    const blind = draw({ seed: (c) => { everything(c); c.setQueryData(CLUSTER_ALERT_KEYS.mine(false), none) } })
    expect(tile(blind, 'downStock')).toContain(en.clusterAlerts.notKnown)
    expect(tile(blind, 'downStock')).not.toMatch(/SAR 0\b/)
  })

  it('the mine | all switch shows only to a holder of decide-all, and all asks the server for every category', async () => {
    expect(draw()).not.toContain('data-cc-alerts-scope')
    const holder = draw({ seed: (c) => { everything(c); c.setQueryData(CLUSTER_ALERT_KEYS.mine(false), mineFixture({ canDecideAll: true })) } })
    expect(holder).toMatch(/aria-pressed="true"[^>]*data-cc-alerts-scope="mine"/)
    const all = draw({ url: `${CLUSTER_ALERTS_PATH}?all=1` })
    expect(all).toMatch(/aria-pressed="true"[^>]*data-cc-alerts-scope="all"/)
    expect(clusterAlertsHref({ all: true, tab: 'accepted', lang: 'ar' })).toBe(`${CLUSTER_ALERTS_PATH}?tab=accepted&all=1&lang=ar`)

    api.get.mockResolvedValue(mineFixture())
    await clusterAlertsApi.mine(true)
    expect(api.get).toHaveBeenCalledWith('CommandCenter/ClusterAlerts/Mine', { scope: 'all' })
    await clusterAlertsApi.mine(false)
    expect(api.get).toHaveBeenLastCalledWith('CommandCenter/ClusterAlerts/Mine', { scope: 'mine' })
  })

  it('the overdue mark shows on an accepted alert older than the setting', () => {
    const html = draw({ url: `${CLUSTER_ALERTS_PATH}?tab=accepted` })
    const card = cardOf(html, 'C0101')
    const rowOf = (store: string) => {
      const at = card.indexOf(`data-cc-alert-row="${store}"`)
      return card.slice(at, card.indexOf('</tr>', at))
    }
    expect(rowOf('P120')).toContain('data-cc-overdue')
    expect(rowOf('P120')).toContain('Overdue: not in the matrix after ⁨14⁩ days')
    expect(rowOf('P120')).toContain('2026-11-10 09:30')
    expect(rowOf('P120')).toContain('cm1')
    expect(rowOf('P121')).not.toContain('data-cc-overdue')
  })

  it('a reader sees only the stores they reach: the page draws the server cut, and a reader reaching none hears why', () => {
    // The server cuts every list to the reader's stores; the page adds none of its own.
    const theirs = mineFixture()
    theirs.categories = theirs.categories.filter((c) => c.category === 'C0202')
    const html = draw({ seed: (c) => { everything(c); c.setQueryData(CLUSTER_ALERT_KEYS.mine(false), theirs) } })
    expect(html).toContain('P210')
    expect(html).not.toContain('P166')
    // Reaching no store: the server's own words (ANALYTICS-438), in the page language.
    const NONE = { en: 'You reach no store.', ar: 'لا تصل إلى أي فرع.' }
    const refused = new ApiError('business', NONE.en, 400, [{ errorCode: 'ANALYTICS-438', internalErrorCode: '', errorMessage: NONE.en }], { message: NONE })
    const none = draw({ url: `${CLUSTER_ALERTS_PATH}?lang=ar`, seed: (c) => { everything(c); failed(c, CLUSTER_ALERT_KEYS.mine(false), refused) } })
    expect(none).toContain(NONE.ar)
    expect(none).not.toContain('data-cc-alert-category')
  })

  it("the measured tab shows 'not measurable' as text, not as zero", () => {
    const html = draw({ url: `${CLUSTER_ALERTS_PATH}?tab=applied` })
    const card = cardOf(html, 'C0101')
    const at = card.indexOf('data-cc-alert-row="P151"')
    const p151 = card.slice(at, card.indexOf('</tr>', at))
    expect(p151).toContain(NOT_MEASURABLE.en)
    expect(p151).not.toMatch(/>0(\.0)?%?</)
    expect(p151).not.toContain('SAR 0')
    const m = card.indexOf('data-cc-alert-row="P150"')
    const p150 = card.slice(m, card.indexOf('</tr>', m))
    expect(p150).toContain('+15.0%')
    expect(p150).toContain('+3.2%')
    expect(card).toContain('does not show that the move caused it')
  })

  it('the no-category-manager tab', () => {
    const unowned = draw({ url: `${CLUSTER_ALERTS_PATH}?tab=unowned` })
    expect(cardOf(unowned, 'C0303')).toContain('P400')
  })

  it('the dismissed tab: reason, note, quiet until, who dismissed (the name, else the user id) and when', async () => {
    const html = draw({ url: `${CLUSTER_ALERTS_PATH}?tab=dismissed` })
    const diapers = cardOf(html, 'C0101')
    const at = diapers.indexOf('data-cc-alert-row="P177"')
    const p177 = diapers.slice(at, diapers.indexOf('</tr>', at))
    expect(p177).toContain('No shelf space')
    expect(p177).toContain('Gondola full until the refit')
    expect(p177).toContain('2027-06-04')
    expect(p177).toContain('Huda Saleh')
    expect(p177).not.toContain('cm1')
    expect(p177).toContain('2026-12-04 10:15')
    expect(p177).toMatch(/href="\/analytics\/command-center\/cluster-alerts\/01JCA0000000000000000P177\?lang=en"/)
    // A broken step dismissed: the step's reason, and the user id where the server knows no name.
    const cosmetics = cardOf(html, 'C0202')
    expect(cosmetics).toContain('data-cc-dismissed-step')
    expect(cosmetics).toContain('The figures are wrong')
    expect(cosmetics).toContain('u.9931')
    expect(cosmetics).toContain('2027-03-01')

    api.get.mockResolvedValue(dismissedFixture())
    await clusterAlertsApi.dismissed()
    expect(api.get).toHaveBeenLastCalledWith('CommandCenter/ClusterAlerts/Dismissed')
  })

  it('Arabic, right to left, in the page words and the server sentences', () => {
    const html = draw({ url: `${CLUSTER_ALERTS_PATH}?lang=ar` })
    expect(html).toMatch(/^<div dir="rtl" lang="ar"/)
    expect(html).toContain(ar.clusterAlerts.title)
    expect(html).toContain(ar.clusterAlerts.tab.open)
    expect(html).toContain('باع فوق المجموعة 2 في 52 من آخر 56 ليلة: انقله إلى المجموعة 3.')
    expect(html).toContain(STEP_REASON.ar)
    expect(html).not.toContain(en.clusterAlerts.tab.open)
    expect(html).not.toContain('Sold above cluster')
    expect(ar.clusterAlerts.title).toMatch(/[؀-ۿ]/)
    expect(ar.menu.range).toMatch(/[؀-ۿ]/)
  })

  it('the workbook comes from the server', async () => {
    api.blob.mockResolvedValue({ blob: new Blob(), filename: 'Accepted cluster moves 2026-12-05.xlsx' })
    await clusterAlertsApi.exportAccepted()
    expect(api.blob).toHaveBeenCalledWith('CommandCenter/ClusterAlerts/Accepted/Export')
  })
})
