/**
 * Oms 1084 (BackOffice spec 5059, door 5062 `GET WasfatyWeb/Staff?filter=&page=` + `GET WasfatyWeb/Staff/Export`) — the
 * Wasfaty staff page opens on the list of staff logins, the same way as the stores page: filter, paged rows with the
 * employee name, a password-set badge, a row opens the 1068 form, New opens the form empty, Export downloads the list.
 */
import { createElement } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { readWasfatyStaffLogin, readWasfatyStaffLoginList } from '@/core/models/wasfaty-login'
import { drawWasfaty, seededWasfaty } from '@/core/wasfaty/test-render'
import en from '@/locales/en/wasfaty-staff.json'
import ar from '@/locales/ar/wasfaty-staff.json'
import commonEn from '@/locales/en/common.json'
import commonAr from '@/locales/ar/common.json'
import { staffLoginKey, staffLoginListKey, wasfatyStaffApi } from './api'
import WasfatyStaffPage from './WasfatyStaffPage'

const GRANT = ['WasfatyStaff:03']
const bundles = { 'wasfaty-staff': { en, ar }, common: { en: commonEn, ar: commonAr } }

const draw = (url: string, entries: [readonly unknown[], unknown][] = [], lng: 'en' | 'ar' = 'en') =>
  drawWasfaty(createElement(WasfatyStaffPage), bundles, { client: seededWasfaty(GRANT, entries), url, lng })

/** Page 1 of 9: one employee with a password, one id that is no longer an Employee (no name) and has none. */
const PAGE_1 = readWasfatyStaffLoginList({
  rows: [
    { staffId: 'E1001', staffName: 'هدى الحربي', clinician: 'CL-55', userName: 'huda.h', passwordSet: true, password: 'LEAK-2' },
    { staffId: 'E1002', staffName: '', clinician: 'CL-56', userName: 'old.user', passwordSet: false },
  ],
  page: 1,
  pageSize: 50,
  totalCount: 9,
})

const rowTag = (html: string, code: string) => new RegExp(`<tr[^>]*data-code="${code}"[^>]*>[\\s\\S]*?</tr>`).exec(html)?.[0] ?? ''

const okFetch = (data: unknown) =>
  vi.fn().mockResolvedValue({
    status: 200,
    ok: true,
    headers: new Headers(),
    json: async () => ({ statusCode: 200, success: true, message: '', errors: [], data }),
  } as unknown as Response)

afterEach(() => vi.unstubAllGlobals())

describe('the Wasfaty staff list (oms 1084)', () => {
  it('opensOnTheList', async () => {
    const fetchStub = okFetch({ rows: [], page: 3, pageSize: 50, totalCount: 0 })
    vi.stubGlobal('fetch', fetchStub)
    const empty = await wasfatyStaffApi.list('hud', 3)
    expect(empty).toEqual({ rows: [], page: 3, pageSize: 50, totalCount: 0 })
    const url = new URL((fetchStub.mock.calls[0] as [string])[0], 'http://x')
    expect(url.pathname).toMatch(/\/WasfatyWeb\/Staff$/)
    expect(Object.fromEntries(url.searchParams)).toEqual({ filter: 'hud', page: '3' })

    const html = draw('/', [[staffLoginListKey('', 1), PAGE_1]])
    expect(html).toMatch(/data-login-state="list"/)
    expect(html).toMatch(/data-testid="staff-logins-count"[^>]*data-count="9"/)
    const huda = rowTag(html, 'E1001')
    // The employee name is free text (isolated, direction auto); the id, clinician and user name stay left-to-right.
    expect(huda).toContain('<bdi>هدى الحربي</bdi>')
    expect(huda).toMatch(/<bdi dir="ltr"[^>]*>CL-55<\/bdi>/)
    expect(huda).toMatch(/<bdi dir="ltr"[^>]*>huda\.h<\/bdi>/)
    expect(huda).toMatch(/data-password-set="true"/)
    expect(rowTag(html, 'E1002')).toMatch(/data-password-set="false"/)
    expect(rowTag(html, 'E1002')).toContain(en.list.passwordNotSet)
    // Nine logins fit on one page: no pager.
    expect(html).not.toContain('Page 1 of')
    expect(html).not.toContain('LEAK-2')
  })

  it('newLoginSaysThePasswordIsRequired', () => {
    const fresh = draw('/?new=1')
    expect(fresh).toMatch(/data-login-state="new"/)
    expect(fresh).toContain(en.new.check)

    const login = readWasfatyStaffLogin({ staffId: 'E2000', staffName: 'New Hire', exists: false, clinician: '', userName: '', passwordSet: false })
    const html = draw('/?code=E2000&new=1', [[staffLoginKey('E2000'), login]])
    expect(html).toContain('data-testid="staff-login-form"')
    expect(html).toContain(en.form.passwordRequired)
    expect(html).not.toContain(en.form.passwordHint)
  })

  it('rowClickOpensTheForm', () => {
    const html = draw('/?q=hu', [[staffLoginListKey('hu', 1), PAGE_1]])
    expect(rowTag(html, 'E1001')).toContain('href="/?code=E1001&amp;q=hu"')
    const login = readWasfatyStaffLogin({ staffId: 'E1001', staffName: 'Huda', exists: true, clinician: 'CL-55', userName: 'huda.h', passwordSet: true })
    const form = draw('/?code=E1001&q=hu', [[staffLoginKey('E1001'), login]])
    expect(form).toMatch(/data-login-state="found"/)
    expect(/<a[^>]*data-testid="staff-logins-back"[^>]*>/.exec(form)?.[0]).toContain('href="/?q=hu"')
  })

  it('exportCallsTheExportRoute', async () => {
    const xlsx = new Blob(['PK'], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
    const fetchStub = vi.fn().mockResolvedValue({
      status: 200,
      ok: true,
      headers: new Headers({ 'Content-Type': xlsx.type }),
      blob: async () => xlsx,
    } as unknown as Response)
    vi.stubGlobal('fetch', fetchStub)

    const file = await wasfatyStaffApi.exportList('hu')

    const url = new URL((fetchStub.mock.calls[0] as [string])[0], 'http://x')
    expect(url.pathname).toMatch(/\/WasfatyWeb\/Staff\/Export$/)
    expect(Object.fromEntries(url.searchParams)).toEqual({ filter: 'hu' })
    expect(file).toEqual({ blob: xlsx, fileName: 'wasfaty-staff-logins.xlsx' })

    const html = draw('/', [[staffLoginListKey('', 1), PAGE_1]], 'ar')
    expect(html).toContain('data-testid="staff-logins-export"')
    expect(html).toContain(ar.list.export)
    expect(html).toContain(ar.list.new)
  })
})
