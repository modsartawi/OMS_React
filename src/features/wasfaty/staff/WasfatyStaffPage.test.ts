/**
 * Oms 1068 (BackOffice spec 5005, door 5013 `GET/PUT WasfatyWeb/Staff/{staffId}`) — a pharmacist's Wasfaty login, drawn
 * to static markup through the real page, query cache and address. A staff id that is not an employee shows the door's
 * refusal inline; the password field is never pre-filled.
 */
import { createElement } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/core/api'
import { readWasfatyStaffLogin } from '@/core/models/wasfaty-login'
import { drawWasfaty, seededWasfaty } from '@/core/wasfaty/test-render'
import en from '@/locales/en/wasfaty-staff.json'
import ar from '@/locales/ar/wasfaty-staff.json'
import { staffLoginKey, wasfatyStaffApi } from './api'
import WasfatyStaffPage from './WasfatyStaffPage'

const GRANT = ['WasfatyStaff:03']
const bundles = { 'wasfaty-staff': { en, ar } }
const SECRET = 'Pw-STAFF-NEVER-SHOWN-31'

const draw = (url: string, entries: [readonly unknown[], unknown][] = [], screens = GRANT, lng: 'en' | 'ar' = 'en') =>
  drawWasfaty(createElement(WasfatyStaffPage), bundles, { client: seededWasfaty(screens, entries), url, lng })

const inputTag = (html: string, id: string) => new RegExp(`<input[^>]*data-testid="${id}"[^>]*>`).exec(html)?.[0] ?? ''

function refused(staffId: string, errorCode: string, words: string) {
  const client = seededWasfaty(GRANT)
  client
    .getQueryCache()
    .build(client, { queryKey: staffLoginKey(staffId) })
    .setState({ status: 'error', error: new ApiError('business', words, 400, [{ errorCode, errorMessage: words, internalErrorCode: '' }]), data: undefined, fetchStatus: 'idle' })
  return drawWasfaty(createElement(WasfatyStaffPage), bundles, { client, url: `/?code=${staffId}` })
}

afterEach(() => vi.unstubAllGlobals())

describe('a pharmacist’s Wasfaty login (oms 1068)', () => {
  it('WasfatyStaff_NotAnEmployee_ShowsTheRefusal', () => {
    const html = refused('C-7788', 'WFL-00003', 'Wrong Staff Id')
    expect(html).toMatch(/data-login-state="refused"/)
    expect(html).toMatch(/data-refusal="WFL-00003"/)
    expect(html).toContain(en.refusal['WFL-00003'])
    expect(html).not.toContain('data-testid="staff-login-form"')
    // Review O5: a failed READ is not a failed save.
    expect(html).toContain(en.refusal.readTitle)
    expect(html).not.toContain(en.refusal.title)
  })

  it('a refusal the page has no words for shows the server’s own', () => {
    const html = refused('E1', 'SOMETHING-ELSE', 'The server said this')
    expect(html).toMatch(/data-refusal="other"/)
    expect(html).toContain('The server said this')
  })

  it('shows the name, clinician id, user name and "password set" — and never the password', () => {
    const login = readWasfatyStaffLogin({ staffId: 'E1001', staffName: 'Huda Al-Harbi', exists: true, clinician: 'CL-55', userName: 'huda.h', passwordSet: true, password: SECRET })
    const html = draw('/?code=E1001', [[staffLoginKey('E1001'), login]])
    expect(html).toMatch(/data-login-state="found"/)
    expect(html).toContain('Huda Al-Harbi')
    expect(inputTag(html, 'staff-login-clinician')).toContain('value="CL-55"')
    expect(inputTag(html, 'staff-login-user')).toContain('value="huda.h"')
    const password = inputTag(html, 'staff-login-password')
    expect(password).toContain('type="password"')
    expect(password).toContain('value=""')
    expect(html).not.toContain(SECRET)
    expect(html).toContain(en.form.passwordHint)
    expect(html).toContain(en.form.passwordSet)
  })

  it('a blank password is sent as keep; clinician and user name trimmed', async () => {
    const fetchStub = vi.fn().mockResolvedValue({
      status: 200,
      ok: true,
      headers: new Headers(),
      json: async () => ({ statusCode: 200, success: true, message: '', errors: [], data: { staffId: 'E1001', staffName: 'H', exists: true, clinician: 'CL-56', userName: 'huda.h', passwordSet: true } }),
    } as unknown as Response)
    vi.stubGlobal('fetch', fetchStub)
    const fresh = await wasfatyStaffApi.save('E1001', { clinician: ' CL-56 ', userName: 'huda.h', password: '' })
    const [url, init] = fetchStub.mock.calls[0] as [string, RequestInit]
    expect(url).toMatch(/WasfatyWeb\/Staff\/E1001$/)
    expect(init.method).toBe('PUT')
    expect(JSON.parse(String(init.body))).toEqual({ clinician: 'CL-56', userName: 'huda.h', password: '' })
    expect(fresh.clinician).toBe('CL-56')
  })

  it('draws in Arabic with the same form', () => {
    const login = readWasfatyStaffLogin({ staffId: 'E1', staffName: 'هدى', exists: false, clinician: '', userName: '', passwordSet: false })
    const html = draw('/?code=E1', [[staffLoginKey('E1'), login]], GRANT, 'ar')
    expect(html).toContain(ar.form.passwordNotSet)
    expect(html).toContain(ar.form.newRow)
  })

  it('🚩 without the grant: the denial, no form', () => {
    const html = draw('/?code=E1', [], ['WasfatyStore:03'])
    expect(html).toContain(en.access.deniedTitle)
    expect(html).not.toContain('data-login-state')
  })
})
