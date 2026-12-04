/**
 * oms 1016 (BackOffice spec 4672, ticket 4680): the command center pages show cluster fit and availability — the
 * scorecard's information block, the store profile's range section, the category profile's cluster and availability
 * sections, and the brief's one more sentence. Static render with the answers seeded in the query cache, in the shapes BO
 * 4680 sends (`__fixtures__/cluster-fit.ts`), on the phase-1 answers as the shipped server sends them (1017).
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import '@/core/i18n'
import { CATEGORY_PROFILE_PATTERN, STORE_PROFILE_PATTERN } from '@/core/command-center-routes'
import { PERMISSIONS_KEY, type PermissionsAnswer } from '@/core/permissions'
import type { CcCategoryProfile, CcLang, CcProfileSection, CcScorecard, CcStoreProfile, CommandCenterHome } from '@/core/models/command-center'
import CategoryProfilePage from './CategoryProfilePage'
import CommandCenterPage from './CommandCenterPage'
import StoreProfilePage from './StoreProfilePage'
import { CC_KEYS } from './api'
import { categoryProfileQuery } from './category-profile-api'
import { SCORECARD_KEYS } from './scorecard-api'
import { storeProfileQuery } from './store-profile-api'
import { categoryFixture } from './__fixtures__/category'
import {
  WALK_IN_ONLY,
  categoryAvailability,
  categoryClusterFit,
  notAvailable,
  restrictedAvailability,
  scorecardClusterFit,
  scorecardClusterFitNotAvailable,
  stockOld,
} from './__fixtures__/cluster-fit'
import { homeFixture } from './__fixtures__/home'
import { mapHomeFixture } from './__fixtures__/map'
import { scorecardFixture } from './__fixtures__/scorecard'
import { storeFixture } from './__fixtures__/store'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), blob: vi.fn() }))
vi.mock('@/core/api', async (actual) => ({ ...(await actual<typeof import('@/core/api')>()), api }))
vi.mock('@/core/copilot-panel', async (actual) => {
  const real = await actual<typeof import('@/core/copilot-panel')>()
  const panel = real.createCopilotPanel()
  const useCopilotPanel = Object.assign(<T,>(pick: (s: ReturnType<typeof panel.getState>) => T) => pick(panel.getState()), panel)
  return { ...real, useCopilotPanel }
})

const permissions: PermissionsAnswer = {
  screens: ['Analytics:03'],
  extras: { fileServerReady: false, notificationCenterOn: false, commandCenterOn: true, nphiesContractVersion: '1.3', canManageRoles: false, canManageUsers: false },
  version: 'v',
}

const render = (url: string, seed: (client: QueryClient) => void, routes?: [string, () => ReturnType<typeof createElement>]) => {
  const client = new QueryClient()
  client.setQueryData(PERMISSIONS_KEY, permissions)
  seed(client)
  const body = routes
    ? createElement(Routes, null, createElement(Route, { path: routes[0], element: routes[1]() }))
    : createElement(CommandCenterPage)
  return renderToStaticMarkup(createElement(QueryClientProvider, { client }, createElement(MemoryRouter, { initialEntries: [url] }, body)))
}

/** The home with a pharmacy's scorecard open, in `lang`. */
const drawScorecard = (card: CcScorecard, lang: CcLang = 'en') =>
  render(`/analytics/command-center?store=${card.store}&lang=${lang}`, (client) => {
    client.setQueryData(CC_KEYS.home(lang), mapHomeFixture(lang) as CommandCenterHome)
    client.setQueryData(SCORECARD_KEYS.scorecard(card.store), card)
  })

/**
 * A category profile with a cluster-fit night held, as BO 4680 answers it: the cluster and availability sections stand
 * before "not available yet", and availability leaves that list.
 */
const held = (profile: CcCategoryProfile, parts: Pick<CcCategoryProfile, 'clusterFit' | 'availability'>): CcCategoryProfile => {
  const at = profile.sections.indexOf('not-available')
  return {
    ...profile,
    ...parts,
    sections: [...profile.sections.slice(0, at), 'cluster-fit', 'availability', ...profile.sections.slice(at)],
    notAvailable: profile.notAvailable.filter((n) => n.section !== 'availability'),
  }
}

const drawCategory = (profile: CcCategoryProfile, url = '/analytics/command-center/category/top/C07?lang=en') =>
  render(
    url,
    (client) => client.setQueryData(categoryProfileQuery({ level: 'top', code: 'C07', scope: { kind: 'chain' }, lang: 'en' }).queryKey, profile),
    [CATEGORY_PROFILE_PATTERN, () => createElement(CategoryProfilePage)],
  )

const drawStore = (profile: CcStoreProfile, lang: CcLang = 'en') =>
  render(
    `/analytics/command-center/store/P166?lang=${lang}`,
    (client) => client.setQueryData(storeProfileQuery({ storeCode: 'P166', period: 'rolling4', lang }).queryKey, profile),
    [STORE_PROFILE_PATTERN, () => createElement(StoreProfilePage)],
  )

/** The markup from `marker` to the end of its element named `tag`. */
const blockOf = (html: string, marker: string, tag = 'section'): string => {
  const at = html.indexOf(marker)
  expect(at, marker).toBeGreaterThan(-1)
  const start = html.lastIndexOf(`<${tag}`, at)
  return html.slice(start, html.indexOf(`</${tag}>`, at))
}

describe('the scorecard panel', () => {
  it("the scorecard's cluster block renders with no colour and the card's flag is unchanged", () => {
    const plain = scorecardFixture()
    const card: CcScorecard = { ...plain, clusterFit: scorecardClusterFit() }
    const html = drawScorecard(card)
    const block = blockOf(html, 'data-cc-cluster-fit="scorecard"')
    // The counts: fit, below the cluster (under), above it (over), too few days, and the worth of moving up (incl. VAT).
    expect(block).toContain('data-cc-count="fit"')
    expect(block).toMatch(/data-cc-count="fit"[\s\S]*?>21</)
    expect(block).toMatch(/data-cc-count="under"[\s\S]*?>4</)
    expect(block).toMatch(/data-cc-count="over"[\s\S]*?>2</)
    expect(block).toMatch(/data-cc-count="tooFewDays"[\s\S]*?>4</)
    expect(block).toContain('184,250')
    expect(block).toContain('incl. VAT')
    expect(block).toContain('Data as of')
    expect(block).toContain('2026-12-02')
    // Its lines, money first, each with the server's mark.
    expect(block.indexOf('96,400')).toBeGreaterThan(-1)
    expect(block.indexOf('96,400')).toBeLessThan(block.indexOf('Sun care'))
    expect(block).toContain('Cluster narrower than its sales')
    // No colour: none of the tone tokens the measures use, no tone attribute.
    for (const tone of ['bg-danger', 'bg-attention', 'bg-success', 'text-danger', 'text-attention', 'text-success', 'data-tone']) {
      expect(block, tone).not.toContain(tone)
    }
    // The card's flag is the card's: the same with the block as without it.
    expect(html).toContain('data-cc-flagged')
    expect(html.match(/data-tone="/g)).toEqual(drawScorecard(plain).match(/data-tone="/g))
    expect(drawScorecard({ ...plain, isFlagged: false, clusterFit: scorecardClusterFit() })).not.toContain('data-cc-flagged')
  })
})

/**
 * The store profile's `range` section as BO 4680's `RangeAsync` writes it after the review (spec 4672 R4, R9): every
 * matrix category of the store, its `mark` and `walkInOnly` cells already in the asked language (`?language=`), the mark's
 * code in `markCode` (not a column).
 */
const rangeSection = (): CcProfileSection => ({
  key: 'range',
  title: { en: 'Cluster fit', ar: 'ملاءمة العنقود' },
  sheet: 'Cluster fit',
  note: { en: 'As of 2026-12-02: 21 categories fit their cluster, 4 sit below it, 2 above it, 4 have too few days.', ar: 'حتى 2026-12-02: 21 فئة ملائمة لعنقودها.' },
  notAvailable: false,
  state: 'available',
  lastGood: '',
  columns: [
    { key: 'category', label: { en: 'Matrix category', ar: 'فئة المصفوفة' }, unit: 'text' },
    { key: 'cluster', label: { en: 'Cluster', ar: 'عنقود الفرع' }, unit: 'count' },
    { key: 'mark', label: { en: 'Cluster fit', ar: 'ملاءمة العنقود' }, unit: 'text' },
    { key: 'moveWorth', label: { en: 'Worth of the move (SAR, walk-in, incl. VAT)', ar: 'قيمة النقل (ريال، مبيعات الحضور، شاملة الضريبة)' }, unit: 'sar' },
    { key: 'stockDeeper', label: { en: 'Stock graded deeper (SAR, at cost)', ar: 'مخزون بدرجة أعمق (ريال، بالتكلفة)' }, unit: 'sar' },
    { key: 'stockNotRanged', label: { en: 'Stock not ranged (SAR, at cost)', ar: 'مخزون غير مدرج (ريال، بالتكلفة)' }, unit: 'sar' },
    { key: 'walkInOnly', label: { en: 'Note', ar: 'ملاحظة' }, unit: 'text' },
  ],
  rows: [
    { category: 'C0712 Sun care', cluster: 3, mark: 'Cluster narrower than its sales', markCode: 'under', moveWorth: 96400, stockDeeper: 9300, stockNotRanged: 4100, walkInOnly: '' },
    { category: 'C0301 Pain relief', cluster: 2, mark: 'Cluster deeper than its sales', markCode: 'over', moveWorth: 41700, stockDeeper: 9300, stockNotRanged: 4100, walkInOnly: WALK_IN_ONLY.en },
    { category: 'C0105 Hair care', cluster: 4, mark: 'Fit', markCode: 'fit', moveWorth: 0, stockDeeper: 0, stockNotRanged: 0, walkInOnly: '' },
  ],
})

describe('not available this morning', () => {
  it('a `not-available` status shows the sentence and the last good date, no figures', () => {
    const sentence = notAvailable().message!.en
    // The scorecard's block.
    const card = drawScorecard({ ...scorecardFixture(), clusterFit: scorecardClusterFitNotAvailable() })
    const block = blockOf(card, 'data-cc-cluster-fit="scorecard"')
    expect(block).toContain(sentence)
    expect(block).toContain('2026-11-30')
    expect(block).not.toContain('data-cc-counts')
    expect(block).not.toContain('data-cc-lines')
    expect(block).not.toContain('SAR')

    // The store profile's range section: the server's sentence in place of its table.
    const store = storeFixture()
    // BO 4680 sends it flagged not available, its note the status sentence (which names the last good day), and no table.
    const staleRange: CcProfileSection = { ...rangeSection(), notAvailable: true, state: 'not-available', lastGood: '2026-11-30', note: notAvailable().message!, columns: [], rows: [] }
    const profile = drawStore({ ...store, sections: [...store.sections, staleRange] })
    const range = blockOf(profile, 'data-cc-profile-section="range"')
    expect(range).toContain(sentence)
    expect(range).toContain('2026-11-30')
    expect(range).not.toContain('<table')
    expect(range).not.toContain('Not available yet')

    // The category profile's two sections.
    const category = drawCategory(
      held(categoryFixture(), {
        clusterFit: categoryClusterFit({ status: notAvailable(), counts: null, categories: [], brokenSteps: [], lines: [] }),
        availability: categoryAvailability({ status: notAvailable(), category: null, chain: null, region: null }),
      }),
    )
    for (const key of ['category-cluster', 'availability']) {
      const section = blockOf(category, `data-cc-cluster-fit="${key}"`)
      expect(section, key).toContain(sentence)
      expect(section, key).toContain('2026-11-30')
      expect(section, key).not.toContain('data-cc-counts')
      expect(section, key).not.toContain('data-cc-availability-figure')
      expect(section, key).not.toContain('%')
    }
  })

  it('a restricted reader sees the server’s sentence where the chain-wide figures are withheld', () => {
    const html = drawCategory(held(categoryFixture(), { clusterFit: categoryClusterFit({ counts: null }), availability: restrictedAvailability() }))
    const availability = blockOf(html, 'data-cc-cluster-fit="availability"')
    expect(availability).toContain('it is not shown to a reader restricted to their stores')
    expect(availability).not.toContain('data-cc-availability-figure')
    // The cluster section keeps the reader's own lines, without the chain-wide counts.
    const cluster = blockOf(html, 'data-cc-cluster-fit="category-cluster"')
    expect(cluster).not.toContain('data-cc-counts')
    expect(cluster).toContain('data-cc-lines')
  })
})

describe('the category profile', () => {
  it('lists a broken step once and shows availability with its five causes', () => {
    const html = drawCategory(held(categoryFixture(), { clusterFit: categoryClusterFit(), availability: categoryAvailability() }))
    const cluster = blockOf(html, 'data-cc-cluster-fit="category-cluster"')
    // The counts, the matrix categories, the lines (each pharmacy a link to its store profile).
    expect(cluster).toContain('data-cc-counts')
    expect(cluster).toContain('data-cc-category="C0712"')
    expect(cluster).toContain('data-cc-category="C0301"')
    expect(cluster).toContain('href="/analytics/command-center/store/P166?lang=en"')
    // The server sent C0712's step 3→4 twice: it is listed once, beside C0301's.
    expect(cluster.match(/data-cc-broken-step="C0712\|3\|4"/g)).toHaveLength(1)
    expect(cluster.match(/data-cc-broken-step="/g)).toHaveLength(2)

    const availability = blockOf(html, 'data-cc-cluster-fit="availability"')
    expect(availability).toContain('Data as of')
    for (const [which, share] of [['category', '91.4%'], ['chain', '88.7%']] as const) {
      const figure = blockOf(availability, `data-cc-availability-figure="${which}"`, 'div')
      expect(figure, which).toContain(share)
    }
    const category = availability.slice(availability.indexOf('data-cc-availability-figure="category"'), availability.indexOf('data-cc-availability-figure="chain"'))
    for (const [cause, count, words] of [
      ['supplierService', '41', 'Supplier service'],
      ['neverImplemented', '17', 'Never implemented'],
      ['recentlyReceived', '9', 'Recently received'],
      ['replenishmentUnderWay', '22', 'Replenishment under way'],
      ['warehouseOutOfStock', '11', 'Warehouse out of stock'],
    ] as const) {
      const at = category.indexOf(`data-cc-cause="${cause}"`)
      expect(at, cause).toBeGreaterThan(-1)
      const row = category.slice(at, category.indexOf('</dd>', at))
      expect(row, cause).toContain(words)
      expect(row, cause).toContain(`>${count}<`)
    }
    // The region in view shows its figure; availability has left the "not available yet" list, the other three stay.
    expect(availability).toContain('data-cc-availability-figure="region"')
    expect(html).not.toContain('data-cc-profile-section="availability"')
    for (const key of ['margin', 'price-index', 'private-label']) expect(html).toContain(`data-cc-profile-section="${key}"`)
    // Both sections stand before the "not available yet" ones.
    expect(html.indexOf('data-cc-cluster-fit="availability"')).toBeLessThan(html.indexOf('data-cc-profile-section="margin"'))
  })

  it('the cluster and availability sections speak Arabic under ?lang=ar', () => {
    const html = drawCategory(
      held(categoryFixture(), { clusterFit: categoryClusterFit(), availability: categoryAvailability() }),
      '/analytics/command-center/category/top/C07?lang=ar',
    )
    const cluster = blockOf(html, 'data-cc-cluster-fit="category-cluster"')
    expect(cluster).toContain('ملاءمة العنقود')
    expect(cluster).toContain('عنقوده أضيق من مبيعاته')
    expect(cluster).toContain('عنقود الفرع')
    expect(blockOf(html, 'data-cc-cluster-fit="availability"')).toContain('التوفر')
  })
})

describe('pharma rows', () => {
  it('a pharma line shows the walk-in-only mark', () => {
    // The scorecard: the pharma line carries the mark, the other line does not.
    const card = blockOf(drawScorecard({ ...scorecardFixture(), clusterFit: scorecardClusterFit() }), 'data-cc-cluster-fit="scorecard"')
    const lineOf = (html: string, id: string) => blockOf(html, `data-cc-line="${id}"`, 'li')
    expect(lineOf(card, 'cf-P166-C0301')).toContain('data-cc-walk-in-only')
    // The server's own words (a label), never the page's stand-in.
    expect(lineOf(card, 'cf-P166-C0301')).toContain(WALK_IN_ONLY.en)
    expect(lineOf(card, 'cf-P166-C0712')).not.toContain('data-cc-walk-in-only')

    // The category profile: the pharma category, its broken step and its line; none on the others.
    const cluster = blockOf(drawCategory(held(categoryFixture(), { clusterFit: categoryClusterFit(), availability: null })), 'data-cc-cluster-fit="category-cluster"')
    expect(blockOf(cluster, 'data-cc-category="C0301"', 'li')).toContain('data-cc-walk-in-only')
    expect(blockOf(cluster, 'data-cc-category="C0712"', 'li')).not.toContain('data-cc-walk-in-only')
    expect(blockOf(cluster, 'data-cc-broken-step="C0301|1|2"', 'li')).toContain('data-cc-walk-in-only')
    expect(blockOf(cluster, 'data-cc-broken-step="C0712|3|4"', 'li')).not.toContain('data-cc-walk-in-only')
    expect(lineOf(cluster, 'cf-P166-C0301')).toContain('data-cc-walk-in-only')

    // In Arabic the mark is the server's Arabic sentence.
    const ar = blockOf(drawScorecard({ ...scorecardFixture(), clusterFit: scorecardClusterFit() }, 'ar'), 'data-cc-cluster-fit="scorecard"')
    expect(lineOf(ar, 'cf-P166-C0301')).toContain(WALK_IN_ONLY.ar)
    expect(lineOf(ar, 'cf-P166-C0301')).not.toContain(WALK_IN_ONLY.en)

    // The store profile's range section: the server's walk-in note in its row.
    const store = storeFixture()
    const range = blockOf(drawStore({ ...store, sections: [...store.sections, rangeSection()] }), 'data-cc-profile-section="range"')
    expect(range).toContain(WALK_IN_ONLY.en)
    expect(range).toContain('Cluster narrower than its sales')
    // Every category of the store, fit included; the mark is one language, never "en / ar".
    expect(range).toContain('C0105 Hair care')
    expect(range).not.toContain(' / عنقوده')
    expect(range).toContain('Money figures include VAT.')
  })
})

describe('the section says which "not available" it is', () => {
  it("the server's state decides, whatever the section's key", () => {
    const store = storeFixture()
    // A range section the server marks not-yet reads "not available yet"; another section marked not-available reads
    // "not available this morning" with its last good day — the page no longer guesses from the key.
    const notYetRange: CcProfileSection = { ...rangeSection(), notAvailable: true, state: 'not-yet', note: { en: 'Built off.', ar: 'متوقف.' }, columns: [], rows: [] }
    const staleProducts: CcProfileSection = {
      ...rangeSection(),
      key: 'stale-products',
      notAvailable: true,
      state: 'not-available',
      lastGood: '2026-11-28',
      note: { en: 'The copy failed.', ar: 'فشل النسخ.' },
      columns: [],
      rows: [],
    }
    const html = drawStore({ ...store, sections: [...store.sections, notYetRange, staleProducts] })
    const range = blockOf(html, 'data-cc-profile-section="range"')
    expect(range).toContain('data-cc-not-available-yet')
    expect(range).not.toContain('data-cc-not-available>')
    const stale = blockOf(html, 'data-cc-profile-section="stale-products"')
    expect(stale).toContain('data-cc-not-available')
    expect(stale).not.toContain('data-cc-not-available-yet')
    expect(stale).toContain('2026-11-28')
    // The private-label mix the server marks not-yet stays "not available yet".
    expect(blockOf(html, 'data-cc-profile-section="private-label-mix"')).toContain('data-cc-not-available-yet')
  })

  it('the store profile asks the server in the page language', async () => {
    api.get.mockResolvedValue(storeFixture())
    api.get.mockClear()
    await storeProfileQuery({ storeCode: 'P166', period: 'rolling4', lang: 'ar' }).queryFn()
    expect(api.get).toHaveBeenCalledWith('CommandCenter/StoreProfile/P166', { language: 'ar' })
  })
})

describe('stock older than the night', () => {
  it("the server's sentence naming the stock's own day stands beside the figures; a current stock says nothing", () => {
    const old = blockOf(drawScorecard({ ...scorecardFixture(), clusterFit: scorecardClusterFit({ stock: stockOld() }) }), 'data-cc-cluster-fit="scorecard"')
    expect(old).toContain('data-cc-stock-old')
    expect(old).toContain('Stock as of 2026-11-29: the stock copy is older than the night.')
    const current = blockOf(drawScorecard({ ...scorecardFixture(), clusterFit: scorecardClusterFit() }), 'data-cc-cluster-fit="scorecard"')
    expect(current).not.toContain('data-cc-stock-old')
    // An older server without the part draws as before.
    expect(blockOf(drawScorecard({ ...scorecardFixture(), clusterFit: scorecardClusterFit({ stock: undefined }) }), 'data-cc-cluster-fit="scorecard"')).not.toContain('data-cc-stock-old')
    const category = blockOf(
      drawCategory(held(categoryFixture(), { clusterFit: categoryClusterFit({ stock: stockOld() }), availability: null })),
      'data-cc-cluster-fit="category-cluster"',
    )
    expect(category).toContain('Stock as of 2026-11-29')
  })
})

describe('too few days', () => {
  it('the places that sold on too few days are listed apart, under their own heading', () => {
    const cluster = blockOf(drawCategory(held(categoryFixture(), { clusterFit: categoryClusterFit(), availability: null })), 'data-cc-cluster-fit="category-cluster"')
    const apart = blockOf(cluster, 'data-cc-too-few-days', 'div')
    expect(apart).toContain('Sold on too few days to be judged')
    expect(apart).toContain('P402')
    expect(apart).toContain('Dammam Corniche')
    expect(apart).toContain('1,850')
    // Not among the ranked lines.
    expect(blockOf(cluster, 'data-cc-lines', 'ol')).not.toContain('P402')
    // None held: no list.
    const none = blockOf(drawCategory(held(categoryFixture(), { clusterFit: categoryClusterFit({ tooFewDays: [] }), availability: null })), 'data-cc-cluster-fit="category-cluster"')
    expect(none).not.toContain('data-cc-too-few-days')
  })
})

describe('no cluster-fit night', () => {
  it('with `clusterFit: null` every page renders as before', () => {
    // The scorecard: byte-identical with the block null, absent, or in state `none`.
    const plain = scorecardFixture()
    const before = drawScorecard(plain)
    expect(before).not.toContain('data-cc-cluster-fit')
    expect(drawScorecard({ ...plain, clusterFit: null })).toBe(before)
    expect(drawScorecard({ ...plain, clusterFit: scorecardClusterFit({ status: { ...notAvailable(), state: 'none', message: null } }) })).toBe(before)

    // The category profile: no cluster section, and availability stays "not available yet" with phase 1's reason.
    const profile = categoryFixture()
    const page = drawCategory(profile)
    expect(drawCategory({ ...profile, clusterFit: null, availability: null })).toBe(page)
    expect(page).not.toContain('data-cc-cluster-fit')
    expect(blockOf(page, 'data-cc-profile-section="availability"')).toContain('Not available yet')

    // The store profile: without a range section, as 948 drew it.
    expect(drawStore(storeFixture())).not.toContain('data-cc-profile-section="range"')

    // The brief: a products section with no notes draws as before.
    const home = homeFixture('en')
    expect(drawHome(home)).not.toContain('data-cc-notes')
  })
})

/** The home with its brief, in English. */
const drawHome = (home: CommandCenterHome) => render('/analytics/command-center?lang=en', (client) => client.setQueryData(CC_KEYS.home('en'), home))

describe('the brief', () => {
  it('the cluster-fit line arrives as one more sentence in the products-and-stock notes', () => {
    const sentence = 'Cluster fit: 1,290 categories fit their cluster, 260 sit below it, 162 above it; moving up is worth SAR 2.3 m.'
    const home = homeFixture('en')
    const brief = home.brief!
    const withNote: CommandCenterHome = {
      ...home,
      brief: {
        ...brief,
        sections: brief.sections.map((s) =>
          s.key === 'products-and-stock' ? { ...s, state: 'ok', lastGoodNight: null, summary: 'Stock is healthy.', notes: [sentence] } : s,
        ),
      },
    }
    const html = drawHome(withNote)
    const at = html.indexOf('data-cc-section="products-and-stock"')
    const products = html.slice(at, html.indexOf('data-cc-section="', at + 1))
    expect(products).toContain('data-cc-notes')
    expect(products).toContain(sentence)
    // Only in its own section.
    expect(html.split(sentence)).toHaveLength(2)
  })
})
