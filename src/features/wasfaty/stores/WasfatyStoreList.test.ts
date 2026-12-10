/**
 * Oms 1084 (BackOffice spec 5059, door 5062 `GET WasfatyWeb/Stores?filter=&page=` + `GET WasfatyWeb/Stores/Export`) — the
 * Wasfaty stores page opens on the list of store logins: filter, paged rows, a password-set badge, a row opens the 1068
 * form, New opens the form empty (type the code, Check), and Export downloads the filtered list from the server.
 */
import { createElement } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { readWasfatyStoreLogin, readWasfatyStoreLoginList } from '@/core/models/wasfaty-login'
import { loginFromParams, loginToParams } from '@/core/wasfaty/login'
import { drawWasfaty, seededWasfaty } from '@/core/wasfaty/test-render'
import en from '@/locales/en/wasfaty-stores.json'
import ar from '@/locales/ar/wasfaty-stores.json'
import commonEn from '@/locales/en/common.json'
import commonAr from '@/locales/ar/common.json'
import { storeLoginKey, storeLoginListKey, wasfatyStoresApi } from './api'
import WasfatyStorePage from './WasfatyStorePage'

const GRANT = ['WasfatyStore:03']
const bundles = { 'wasfaty-stores': { en, ar }, common: { en: commonEn, ar: commonAr } }

const draw = (url: string, entries: [readonly unknown[], unknown][] = [], lng: 'en' | 'ar' = 'en') =>
  drawWasfaty(createElement(WasfatyStorePage), bundles, { client: seededWasfaty(GRANT, entries), url, lng })

/** Page 2 of 123 logins: one with a password, one without (a NUPCO licence row, so no OMS store name). */
const PAGE_2 = readWasfatyStoreLoginList({
  rows: [
    { storeCode: 'S151', storeName: 'Riyadh Olaya', userName: 'store.s151', senderId: 'SND-151', passwordSet: true, password: 'LEAK-1' },
    { storeCode: 'EPHP-9', storeName: '', userName: 'nupco.9', senderId: 'EPHP-9', passwordSet: false },
  ],
  page: 2,
  pageSize: 50,
  totalCount: 123,
})

const rowTag = (html: string, code: string) => new RegExp(`<tr[^>]*data-code="${code}"[^>]*>[\\s\\S]*?</tr>`).exec(html)?.[0] ?? ''

afterEach(() => vi.unstubAllGlobals())

describe('the Wasfaty stores list (oms 1084)', () => {
  it('opensOnTheList', async () => {
    // The address: no code = the list; the filter and a page past the first ride in it.
    const address = loginFromParams(new URLSearchParams('q= ola &page=2'))
    expect(address).toEqual({ code: '', isNew: false, filter: 'ola', page: 2 })
    expect(loginToParams(address).toString()).toBe('q=ola&page=2')
    expect(loginFromParams(new URLSearchParams('page=0')).page).toBe(1)

    // The door is asked with the filter and the page; an empty filter is not sent.
    const fetchStub = vi.fn().mockResolvedValue({
      status: 200,
      ok: true,
      headers: new Headers(),
      json: async () => ({ statusCode: 200, success: true, message: '', errors: [], data: { rows: [], page: 1, pageSize: 50, totalCount: 0 } }),
    } as unknown as Response)
    vi.stubGlobal('fetch', fetchStub)
    await wasfatyStoresApi.list('ola', 2)
    await wasfatyStoresApi.list('', 1)
    const urls = (fetchStub.mock.calls as [string][]).map(([u]) => new URL(u, 'http://x'))
    expect(urls[0].pathname).toMatch(/\/WasfatyWeb\/Stores$/)
    expect(Object.fromEntries(urls[0].searchParams)).toEqual({ filter: 'ola', page: '2' })
    expect(Object.fromEntries(urls[1].searchParams)).toEqual({ page: '1' })

    // The page draws the rows of the address's filter and page, a badge per row, and the pager.
    const html = draw('/?q=ola&page=2', [[storeLoginListKey('ola', 2), PAGE_2]])
    expect(html).toMatch(/data-login-state="list"/)
    expect(html).toMatch(/data-testid="store-logins-count"[^>]*data-count="123"/)
    const s151 = rowTag(html, 'S151')
    expect(s151).toContain('Riyadh Olaya')
    expect(s151).toContain('store.s151')
    expect(s151).toContain('SND-151')
    expect(s151).toMatch(/data-password-set="true"/)
    expect(s151).toContain(en.list.passwordSet)
    const nupco = rowTag(html, 'EPHP-9')
    expect(nupco).toMatch(/data-password-set="false"/)
    expect(nupco).toContain(en.list.passwordNotSet)
    // Codes, user names and sender ids stay left-to-right.
    expect(s151).toMatch(/<bdi dir="ltr"[^>]*>store\.s151<\/bdi>/)
    expect(s151).toMatch(/<bdi dir="ltr"[^>]*>SND-151<\/bdi>/)
    // Page 2 of 3 (123 logins, 50 a page).
    expect(html).toContain('aria-label="')
    expect(html).toMatch(/Page 2 of 3/)
    // Never a password.
    expect(html).not.toContain('LEAK-1')
    // The filter box shows the address's filter.
    expect(html).toMatch(/<input[^>]*data-testid="store-logins-filter-box"[^>]*value="ola"/)
  })

  it('an empty list says so', () => {
    const empty = readWasfatyStoreLoginList({ rows: [], page: 1, pageSize: 50, totalCount: 0 })
    const html = draw('/', [[storeLoginListKey('', 1), empty]])
    expect(html).toContain(en.list.none)
    expect(html).not.toContain('<tr data-code')
  })

  it('newLoginSaysThePasswordIsRequired', () => {
    // New opens the code box with Check, and no form yet.
    const fresh = draw('/?new=1')
    expect(fresh).toMatch(/data-login-state="new"/)
    expect(fresh).toContain(en.new.check)
    expect(fresh).toContain(en.new.prompt)
    expect(fresh).not.toContain('data-testid="store-login-form"')

    // Checked: a known store with no login yet — the password is required, never "leave blank".
    const login = readWasfatyStoreLogin({ storeCode: 'S300', exists: false, userName: '', senderId: '', passwordSet: false })
    const html = draw('/?code=S300&new=1', [[storeLoginKey('S300'), login]])
    expect(html).toContain('data-testid="store-login-form"')
    expect(html).toContain(en.form.passwordRequired)
    expect(en.form.passwordRequired).toBe('Required for a new login.')
    expect(html).not.toContain(en.form.passwordHint)

    // A login that HAS a password keeps the "leave blank" hint.
    const set = readWasfatyStoreLogin({ storeCode: 'S151', exists: true, userName: 'u', senderId: 's', passwordSet: true })
    const edit = draw('/?code=S151', [[storeLoginKey('S151'), set]])
    expect(edit).toContain(en.form.passwordHint)
    expect(edit).not.toContain(en.form.passwordRequired)
  })

  it('rowClickOpensTheForm', () => {
    const html = draw('/?q=ola&page=2', [[storeLoginListKey('ola', 2), PAGE_2]])
    // Each row opens that code's form, keeping the list's filter and page for the way back.
    expect(rowTag(html, 'S151')).toContain('href="/?code=S151&amp;q=ola&amp;page=2"')
    expect(rowTag(html, 'EPHP-9')).toContain('href="/?code=EPHP-9&amp;q=ola&amp;page=2"')

    // The form shows a way back to the same list.
    const login = readWasfatyStoreLogin({ storeCode: 'S151', exists: true, userName: 'u', senderId: 's', passwordSet: true })
    const form = draw('/?code=S151&q=ola&page=2', [[storeLoginKey('S151'), login]])
    expect(form).toMatch(/data-login-state="found"/)
    expect(/<a[^>]*data-testid="store-logins-back"[^>]*>/.exec(form)?.[0]).toContain('href="/?q=ola&amp;page=2"')
  })

  it('exportCallsTheExportRoute', async () => {
    const xlsx = new Blob(['PK'], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
    const fetchStub = vi.fn().mockResolvedValue({
      status: 200,
      ok: true,
      headers: new Headers({ 'Content-Type': xlsx.type, 'Content-Disposition': 'attachment; filename=wasfaty-store-logins.xlsx' }),
      blob: async () => xlsx,
    } as unknown as Response)
    vi.stubGlobal('fetch', fetchStub)

    const file = await wasfatyStoresApi.exportList('ola')

    const url = new URL((fetchStub.mock.calls[0] as [string])[0], 'http://x')
    expect(url.pathname).toMatch(/\/WasfatyWeb\/Stores\/Export$/)
    // The filtered list — the filter, never a page.
    expect(Object.fromEntries(url.searchParams)).toEqual({ filter: 'ola' })
    expect(file).toEqual({ blob: xlsx, fileName: 'wasfaty-store-logins.xlsx' })

    // A server that names no file still saves under the contract's name.
    fetchStub.mockResolvedValueOnce({ status: 200, ok: true, headers: new Headers({ 'Content-Type': xlsx.type }), blob: async () => xlsx } as unknown as Response)
    expect((await wasfatyStoresApi.exportList('')).fileName).toBe('wasfaty-store-logins.xlsx')

    // The page's Export and New buttons are on the list.
    const html = draw('/', [[storeLoginListKey('', 1), PAGE_2]])
    expect(html).toContain('data-testid="store-logins-export"')
    expect(html).toContain(en.list.export)
    expect(html).toContain(en.list.new)
  })

  it('draws the list in Arabic', () => {
    const html = draw('/?q=ola&page=2', [[storeLoginListKey('ola', 2), PAGE_2]], 'ar')
    expect(html).toContain(ar.list.passwordSet)
    expect(html).toContain(ar.list.new)
    expect(html).toContain(ar.col.storeCode)
  })
})
