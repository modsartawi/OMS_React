/**
 * Oms 1069 (BackOffice spec 5005, doors 5014 `GET WasfatyWeb/Drugs`, `POST WasfatyWeb/Drugs/{drugId}/Block|Unblock|Review`)
 * — the Wasfaty drug list, drawn to static markup through the real page, query cache and address. The selected drug's
 * Block / Unblock / Review are enabled only when they apply.
 */
import { createElement } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { drawWasfaty, seededWasfaty } from '@/core/wasfaty/test-render'
import { readWasfatyDrugRows } from '@/core/models/wasfaty-drugs'
import en from '@/locales/en/wasfaty-drugs.json'
import ar from '@/locales/ar/wasfaty-drugs.json'
import { DRUGS_KEY, wasfatyDrugsApi } from './api'
import { DRUG_WIRE } from './drug-fixtures'
import WasfatyDrugListPage, { storeFreshDrugRows } from './WasfatyDrugListPage'

const GRANT = ['WasfatyItemMaster:03']
const bundles = { 'wasfaty-drugs': { en, ar } }

const draw = (url: string, entries: [readonly unknown[], unknown][] = [[DRUGS_KEY, readWasfatyDrugRows(DRUG_WIRE)]], screens = GRANT, lng: 'en' | 'ar' = 'en') =>
  drawWasfaty(createElement(WasfatyDrugListPage), bundles, { client: seededWasfaty(screens, entries), url, lng })

/** The `<button>` tag whose `data-action` is `action`. */
const button = (html: string, action: string) => new RegExp(`<button[^>]*data-action="${action}"[^>]*>`).exec(html)?.[0] ?? ''
const enabled = (html: string, action: string) => {
  const tag = button(html, action)
  expect(tag, `${action} is drawn`).not.toBe('')
  return !/\sdisabled=""/.test(tag)
}

const okFetch = (data: unknown) =>
  vi.fn().mockResolvedValue({
    status: 200,
    ok: true,
    headers: new Headers(),
    json: async () => ({ statusCode: 200, success: true, message: '', errors: [], data }),
  } as unknown as Response)

afterEach(() => vi.unstubAllGlobals())

describe('the Wasfaty drug list (oms 1069)', () => {
  it('WasfatyDrugList_BlockOnlyOnAnUnblockedDrug', () => {
    const unblocked = draw('/?drug=12&item=100201')
    expect(unblocked).toMatch(/data-selected-drug="12"/)
    expect(enabled(unblocked, 'block')).toBe(true)
    expect(enabled(unblocked, 'unblock')).toBe(false)

    const blocked = draw('/?drug=13&item=200300')
    expect(enabled(blocked, 'block')).toBe(false)
    expect(enabled(blocked, 'unblock')).toBe(true)

    const none = draw('/')
    for (const action of ['block', 'unblock', 'review']) expect(enabled(none, action)).toBe(false)
  })

  it('WasfatyDrugList_ReviewUpdatesTheRow', async () => {
    const client = seededWasfaty(GRANT, [[DRUGS_KEY, readWasfatyDrugRows(DRUG_WIRE)]])
    const before = drawWasfaty(createElement(WasfatyDrugListPage), bundles, { client, url: '/?drug=12&item=100201' })
    expect(before).toMatch(/data-need-review="true"/)
    expect(enabled(before, 'review')).toBe(true)

    // The door answers the drug's fresh rows: both items of drug 12, reviewed.
    const fresh = DRUG_WIRE.filter((r) => r.drugId === 12).map((r) => ({ ...r, needReview: false }))
    const fetchStub = okFetch(fresh)
    vi.stubGlobal('fetch', fetchStub)
    const answer = await wasfatyDrugsApi.act(12, 'review')
    const [url, init] = fetchStub.mock.calls[0] as [string, RequestInit]
    expect(url).toMatch(/WasfatyWeb\/Drugs\/12\/Review$/)
    expect(init.method).toBe('POST')
    storeFreshDrugRows(client, 12, answer)

    const after = drawWasfaty(createElement(WasfatyDrugListPage), bundles, { client, url: '/?drug=12&item=100201' })
    expect(after).toMatch(/data-selected-drug="12"/)
    expect(after).toMatch(/data-need-review="false"/)
    expect(after).toContain(en.selected.reviewed)
    expect(enabled(after, 'review')).toBe(false)
    // Every row of the drug replaced in place; the other drug untouched.
    const list = client.getQueryData<ReturnType<typeof readWasfatyDrugRows>>(DRUGS_KEY) ?? []
    expect(list.map((r) => [r.drugId, r.itemNumber, r.needReview, r.blocked])).toEqual([
      [12, '100200', false, false],
      [12, '100201', false, false],
      [13, '200300', false, true],
    ])
  })

  it('Block and Unblock call their own doors', async () => {
    const fetchStub = okFetch([])
    vi.stubGlobal('fetch', fetchStub)
    await wasfatyDrugsApi.act(13, 'unblock')
    await wasfatyDrugsApi.act(12, 'block')
    expect(fetchStub.mock.calls.map((c) => String(c[0]).replace(/^.*WasfatyWeb/, 'WasfatyWeb'))).toEqual(['WasfatyWeb/Drugs/13/Unblock', 'WasfatyWeb/Drugs/12/Block'])
  })

  it('Review is enabled only on a drug that needs review', () => {
    expect(enabled(draw('/?drug=12&item=100200'), 'review')).toBe(true)
    expect(enabled(draw('/?drug=13&item=200300'), 'review')).toBe(false)
  })

  it('the search and the filter narrow the rows the count and the Excel file read', () => {
    const shown = (url: string) => Number(/data-shown="(\d+)"/.exec(draw(url))?.[1])
    expect(shown('/')).toBe(3)
    expect(shown('/?show=blocked')).toBe(1)
    expect(shown('/?show=needReview')).toBe(2)
    expect(shown('/?q=panadol')).toBe(1)
    expect(shown('/?q=metformin%20100201')).toBe(1)
    expect(shown('/?q=nothing-like-this')).toBe(0)
  })

  it('draws in Arabic with the same actions', () => {
    const html = draw('/?drug=13&item=200300', undefined, GRANT, 'ar')
    expect(html).toContain(ar.action.unblock)
    expect(enabled(html, 'unblock')).toBe(true)
  })

  it('🚩 without the grant: the denial, no list', () => {
    const html = draw('/', undefined, ['WasfatyStore:03'])
    expect(html).toContain(en.access.deniedTitle)
    expect(html).not.toContain('data-action=')
  })
})
