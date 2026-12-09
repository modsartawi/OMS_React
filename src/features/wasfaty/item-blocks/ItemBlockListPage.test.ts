/**
 * Oms 1067 (BackOffice spec 5005, door 5012 `GET WasfatyWeb/ItemBlocks?storeCode=&itemNumber=`) — the item block list:
 * every store × item block with who and when, filtered by store and item. The filter lives in the address
 * (`?store=&item=`), is sent to the door as typed (trimmed, upper-cased: the door matches exactly), and the rows the door
 * answered for that filter are what the page draws and exports.
 */
import { createElement } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { readItemBlockRows } from '@/core/models/wasfaty-item-blocks'
import { lookupSheetRows } from '@/core/wasfaty/export'
import { drawWasfaty, seededWasfaty } from '@/core/wasfaty/test-render'
import en from '@/locales/en/wasfaty-item-blocks.json'
import ar from '@/locales/ar/wasfaty-item-blocks.json'
import { itemBlocksApi, itemBlocksKey } from './api'
import { itemBlockColumns } from './columns'
import { filterFromParams, filterToParams } from './filter'
import ItemBlockListPage from './ItemBlockListPage'

const GRANT = ['WasfatyItemBlockInquiry:03']
const bundles = { 'wasfaty-item-blocks': { en, ar } }

const ALL = readItemBlockRows([
  { storeCode: 'S101', itemNumber: '100200', description: 'Metformin 500 mg', blockedUser: 'ahmad', blockedTime: '2026-12-01T09:30:00' },
  { storeCode: 'S101', itemNumber: '100201', description: '', blockedUser: 'sara', blockedTime: null },
  { storeCode: 'S102', itemNumber: '100200', description: 'Metformin 500 mg', blockedUser: 'ahmad', blockedTime: '2026-12-02T11:00:00' },
])
const S101_100200 = ALL.slice(0, 1)

const draw = (url: string, entries: [readonly unknown[], unknown][] = [], screens = GRANT, lng: 'en' | 'ar' = 'en') =>
  drawWasfaty(createElement(ItemBlockListPage), bundles, { client: seededWasfaty(screens, entries), url, lng })

const okFetch = (data: unknown) =>
  vi.fn().mockResolvedValue({
    status: 200,
    ok: true,
    headers: new Headers(),
    json: async () => ({ statusCode: 200, success: true, message: '', errors: [], data }),
  } as unknown as Response)

const inputTag = (html: string, id: string) => new RegExp(`<input[^>]*data-testid="${id}"[^>]*>`).exec(html)?.[0] ?? ''
const countOf = (html: string) => /data-testid="item-blocks-count"[^>]*data-count="(\d+)"/.exec(html)?.[1]

afterEach(() => vi.unstubAllGlobals())

describe('the item block list (oms 1067)', () => {
  it('ItemBlockList_FiltersByStoreAndItem', async () => {
    // The address carries the filter, trimmed and upper-cased as the door matches it.
    const filter = filterFromParams(new URLSearchParams('store= s101 &item=100200'))
    expect(filter).toEqual({ store: 'S101', item: '100200' })
    expect(filterToParams(filter).toString()).toBe('store=S101&item=100200')
    expect(filterToParams({ store: '', item: '' }).toString()).toBe('')

    // The door is asked with both filters; an empty one is not sent (all stores / all items).
    const fetchStub = okFetch([{ storeCode: 'S101', itemNumber: '100200', description: 'Metformin 500 mg', blockedUser: 'ahmad', blockedTime: '2026-12-01T09:30:00' }])
    vi.stubGlobal('fetch', fetchStub)
    expect(await itemBlocksApi.list(filter)).toEqual(S101_100200)
    await itemBlocksApi.list({ store: 'S101', item: '' })
    await itemBlocksApi.list({ store: '', item: '' })
    const urls = (fetchStub.mock.calls as [string][]).map(([u]) => new URL(u, 'http://x'))
    expect(urls[0].pathname).toMatch(/\/WasfatyWeb\/ItemBlocks$/)
    expect(Object.fromEntries(urls[0].searchParams)).toEqual({ storeCode: 'S101', itemNumber: '100200' })
    expect(Object.fromEntries(urls[1].searchParams)).toEqual({ storeCode: 'S101' })
    expect(Object.fromEntries(urls[2].searchParams)).toEqual({})

    // Each filter is its own read: the page draws the answer for the address's filter, not another one's.
    const entries: [readonly unknown[], unknown][] = [
      [itemBlocksKey({ store: '', item: '' }), ALL],
      [itemBlocksKey(filter), S101_100200],
    ]
    const filtered = draw('/?store=S101&item=100200', entries)
    expect(countOf(filtered)).toBe('1')
    expect(inputTag(filtered, 'item-blocks-store')).toContain('value="S101"')
    expect(inputTag(filtered, 'item-blocks-item')).toContain('value="100200"')
    expect(countOf(draw('/', entries))).toBe('3')
  })

  it('every block shows who and when, in the grid and in the Excel file alike', () => {
    const sheet = lookupSheetRows(itemBlockColumns(), ALL, (k) => `col.${k}`)
    expect(sheet.header).toEqual(['col.storeCode', 'col.itemNumber', 'col.description', 'col.blockedUser', 'col.blockedTime'])
    expect(sheet.body[0].slice(0, 4)).toEqual(['S101', '100200', 'Metformin 500 mg', 'ahmad'])
    expect(sheet.body[0][4]).toMatch(/2026/)
    expect(sheet.body[1][4]).toBe('')
  })

  it('no block for the filter says so', () => {
    const html = draw('/?store=S999', [[itemBlocksKey({ store: 'S999', item: '' }), []]])
    expect(html).toContain(en.list.none)
    expect(countOf(html)).toBe('0')
  })

  it('draws in Arabic', () => {
    const html = draw('/', [[itemBlocksKey({ store: '', item: '' }), ALL]], GRANT, 'ar')
    expect(html).toContain(ar.filter.store)
  })

  it('🚩 without the grant: the denial, no list', () => {
    const html = draw('/', [[itemBlocksKey({ store: '', item: '' }), ALL]], ['WasfatyItemBlockImport:03'])
    expect(html).toContain(en.access.deniedTitle)
    expect(html).not.toContain('item-blocks-count')
  })
})
