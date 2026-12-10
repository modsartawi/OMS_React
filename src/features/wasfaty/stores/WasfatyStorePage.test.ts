/**
 * Oms 1068 (BackOffice spec 5005, door 5013 `GET/PUT WasfatyWeb/Stores/{storeCode}`) — a store's Wasfaty login, drawn to
 * static markup through the real page, query cache and address. The password is never shown: the field is never
 * pre-filled, the answer's "password set" is all the page knows, and a blank password is sent as "keep the stored one".
 */
import { createElement } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/core/api'
import { readWasfatyStoreLogin } from '@/core/models/wasfaty-login'
import { drawWasfaty, seededWasfaty } from '@/core/wasfaty/test-render'
import en from '@/locales/en/wasfaty-stores.json'
import ar from '@/locales/ar/wasfaty-stores.json'
import { storeLoginKey, wasfatyStoresApi } from './api'
import WasfatyStorePage from './WasfatyStorePage'

const GRANT = ['WasfatyStore:03']
const bundles = { 'wasfaty-stores': { en, ar } }
const SECRET = 'Pw-NEVER-ON-SCREEN-77'

const draw = (url: string, entries: [readonly unknown[], unknown][] = [], screens = GRANT, lng: 'en' | 'ar' = 'en') =>
  drawWasfaty(createElement(WasfatyStorePage), bundles, { client: seededWasfaty(screens, entries), url, lng })

/** The `<input>` tags of the markup whose `data-testid` is `id`. */
const inputTag = (html: string, id: string) => new RegExp(`<input[^>]*data-testid="${id}"[^>]*>`).exec(html)?.[0] ?? ''

/** A cache whose read of `code` failed with `code`'s refusal, as the door's 400 envelope throws it. */
function refused(storeCode: string, errorCode: string, words: string) {
  const client = seededWasfaty(GRANT)
  client
    .getQueryCache()
    .build(client, { queryKey: storeLoginKey(storeCode) })
    .setState({ status: 'error', error: new ApiError('business', words, 400, [{ errorCode, errorMessage: words, internalErrorCode: '' }]), data: undefined, fetchStatus: 'idle' })
  return drawWasfaty(createElement(WasfatyStorePage), bundles, { client, url: `/?code=${storeCode}` })
}

const okFetch = (data: unknown) =>
  vi.fn().mockResolvedValue({
    status: 200,
    ok: true,
    headers: new Headers(),
    json: async () => ({ statusCode: 200, success: true, message: '', errors: [], data }),
  } as unknown as Response)

afterEach(() => vi.unstubAllGlobals())

describe('a store’s Wasfaty login (oms 1068)', () => {
  it('WasfatyStore_PasswordFieldNeverPrefilled', () => {
    // Even an answer that (wrongly) carried a password: the reader keeps only the agreed fields, and the field is empty.
    const login = readWasfatyStoreLogin({ storeCode: 'S101', exists: true, userName: 'store.s101', senderId: 'SND-101', passwordSet: true, password: SECRET })
    const html = draw('/?code=S101', [[storeLoginKey('S101'), login]])

    expect(html).toMatch(/data-login-state="found"/)
    expect(inputTag(html, 'store-login-user')).toContain('value="store.s101"')
    expect(inputTag(html, 'store-login-sender')).toContain('value="SND-101"')
    const password = inputTag(html, 'store-login-password')
    expect(password).toContain('type="password"')
    expect(password).toContain('value=""')
    // The browser must not fill it from a saved login either.
    expect(password).toContain('autoComplete="new-password"')
    expect(html).not.toContain(SECRET)
    expect(html).toContain(en.form.passwordHint)
    expect(html).toMatch(/data-password-set="true"[^>]*>[^<]*/)
    expect(html).toContain(en.form.passwordSet)
  })

  it('a store with no password says "not set", and a new row says all three fields are needed', () => {
    const login = readWasfatyStoreLogin({ storeCode: 'S102', exists: false, userName: '', senderId: '', passwordSet: false })
    const html = draw('/?code=S102', [[storeLoginKey('S102'), login]])
    expect(html).toContain(en.form.passwordNotSet)
    expect(html).toMatch(/data-password-set="false"/)
    expect(html).toContain(en.form.newRow)
    expect(inputTag(html, 'store-login-password')).toContain('value=""')
  })

  it('WasfatyStore_BlankPassword_SentAsKeep', async () => {
    const fetchStub = okFetch({ storeCode: 'S101', exists: true, userName: 'store.s101', senderId: 'SND-9', passwordSet: true })
    vi.stubGlobal('fetch', fetchStub)

    const fresh = await wasfatyStoresApi.save('S101', { userName: ' store.s101 ', senderId: 'SND-9', password: '' })

    const [url, init] = fetchStub.mock.calls[0] as [string, RequestInit]
    expect(url).toMatch(/WasfatyWeb\/Stores\/S101$/)
    expect(init.method).toBe('PUT')
    // The contract's "keep": the password goes as an empty string — never omitted, never a placeholder.
    expect(JSON.parse(String(init.body))).toEqual({ userName: 'store.s101', senderId: 'SND-9', password: '' })
    expect(fresh).toEqual({ storeCode: 'S101', exists: true, userName: 'store.s101', senderId: 'SND-9', passwordSet: true })
  })

  it('a typed password goes as typed (not trimmed), and the store code is escaped in the path', async () => {
    const fetchStub = okFetch({ storeCode: 'EPHP/1', exists: true, userName: 'u', senderId: 'EPHP/1', passwordSet: true })
    vi.stubGlobal('fetch', fetchStub)
    await wasfatyStoresApi.save('EPHP/1', { userName: 'u', senderId: 'EPHP/1', password: ' p w ' })
    const [url, init] = fetchStub.mock.calls[0] as [string, RequestInit]
    expect(url).toMatch(/WasfatyWeb\/Stores\/EPHP%2F1$/)
    expect(JSON.parse(String(init.body)).password).toBe(' p w ')
  })

  it('an unknown store code shows the refusal inline', () => {
    const html = refused('ZZ99', 'WFL-00001', 'Wrong Store Code')
    expect(html).toMatch(/data-refusal="WFL-00001"/)
    expect(html).toContain(en.refusal['WFL-00001'])
    expect(html).not.toContain('data-testid="store-login-password"')
    // Review O5: a failed READ is not a failed save.
    expect(html).toContain(en.refusal.readTitle)
    expect(html).not.toContain(en.refusal.title)
  })

  it('no store code yet: the list, no login read (oms 1084)', () => {
    const html = draw('/')
    expect(html).toMatch(/data-login-state="list"/)
    expect(html).not.toContain('data-testid="store-login-form"')
  })

  it('draws in Arabic with the same form', () => {
    const login = readWasfatyStoreLogin({ storeCode: 'S101', exists: true, userName: 'u', senderId: 's', passwordSet: true })
    const html = draw('/?code=S101', [[storeLoginKey('S101'), login]], GRANT, 'ar')
    expect(html).toContain(ar.form.passwordHint)
    expect(inputTag(html, 'store-login-password')).toContain('value=""')
  })

  it('🚩 without the grant: the denial, no form', () => {
    const login = readWasfatyStoreLogin({ storeCode: 'S101', exists: true, userName: 'u', senderId: 's', passwordSet: true })
    const html = draw('/?code=S101', [[storeLoginKey('S101'), login]], ['WasfatyStaff:03'])
    expect(html).toContain(en.access.deniedTitle)
    expect(html).not.toContain('data-login-state')
  })
})
