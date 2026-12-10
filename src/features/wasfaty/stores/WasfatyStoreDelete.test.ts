/**
 * Oms 1085 (BackOffice spec 5059, door 5063 `DELETE WasfatyWeb/Stores/{storeCode} { confirm }`) — an existing store login
 * is deleted from its form after its code is typed again: the dialog's Delete stays disabled until the typed code matches
 * (trimmed, case-blind, as the door compares it), the confirmation goes in the body, the list refreshes with a "Deleted"
 * toast, and the door's `WFL-00005` / `WFL-00006` refusals show in the page's own words.
 */
import { createElement } from 'react'
import { QueryClient } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/core/api'
import { readWasfatyStoreLogin, readWasfatyStoreLoginList } from '@/core/models/wasfaty-login'
import { notify } from '@/core/services/notify'
import { deleteConfirmed, loginRefusalCode } from '@/core/wasfaty/login'
import LoginDeleteDialog from '@/core/wasfaty/LoginDeleteDialog'
import LoginRefusal from '@/core/wasfaty/LoginRefusal'
import { drawWasfaty, seededWasfaty } from '@/core/wasfaty/test-render'
import en from '@/locales/en/wasfaty-stores.json'
import ar from '@/locales/ar/wasfaty-stores.json'
import { STORE_LOGIN_LIST_KEY, storeLoginDeleted, storeLoginKey, storeLoginListKey, wasfatyStoresApi } from './api'
import WasfatyStorePage from './WasfatyStorePage'

const GRANT = ['WasfatyStore:03']
const NS = 'wasfaty-stores'
const bundles = { [NS]: { en, ar } }

const draw = (url: string, entries: [readonly unknown[], unknown][] = [], lng: 'en' | 'ar' = 'en') =>
  drawWasfaty(createElement(WasfatyStorePage), bundles, { client: seededWasfaty(GRANT, entries), url, lng })

const answer = (status: number, body: unknown) =>
  vi.fn().mockResolvedValue({ status, ok: status < 400, headers: new Headers(), json: async () => body } as unknown as Response)

const refusal = (errorCode: string, message: string) =>
  answer(400, { statusCode: 400, success: false, message, errors: [{ errorCode, errorMessage: message, internalErrorCode: '' }], data: null })

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('deleting a store login (oms 1085)', () => {
  it('deleteNeedsTheCodeTyped', () => {
    // An existing login's form carries Delete; a store with no login yet has nothing to delete.
    const found = readWasfatyStoreLogin({ storeCode: 'S151', exists: true, userName: 'u', senderId: 's', passwordSet: true })
    const form = draw('/?code=S151', [[storeLoginKey('S151'), found]])
    expect(form).toContain('data-testid="store-login-delete"')
    expect(form).toContain(en.delete.open)
    const none = readWasfatyStoreLogin({ storeCode: 'S300', exists: false, userName: '', senderId: '', passwordSet: false })
    expect(draw('/?code=S300&new=1', [[storeLoginKey('S300'), none]])).not.toContain('data-testid="store-login-delete"')

    // The dialog (the app's Modal, never a browser confirm) asks for the code again; its Delete starts disabled.
    const dialog = drawWasfaty(
      createElement(LoginDeleteDialog, { ns: NS, code: 'S151', open: true, testId: 'store-login-delete', onClose: () => {}, onDelete: async () => 'S151', onDeleted: () => {}, onGone: () => {} }),
      bundles,
    )
    expect(dialog).toMatch(/<dialog/)
    expect(dialog).toContain(en.delete.title)
    expect(dialog).toContain(en.delete.box)
    expect(/<input[^>]*data-testid="store-login-delete-typed"[^>]*>/.exec(dialog)?.[0]).toContain('value=""')
    expect(/<button[^>]*data-testid="store-login-delete-confirm"[^>]*>/.exec(dialog)?.[0]).toMatch(/disabled=""/)

    // It is enabled only by the code itself — trimmed and case-blind, as the door compares it.
    expect(deleteConfirmed('S151', '')).toBe(false)
    expect(deleteConfirmed('S151', 'S15')).toBe(false)
    expect(deleteConfirmed('S151', 'S1511')).toBe(false)
    expect(deleteConfirmed('S151', 'S151')).toBe(true)
    expect(deleteConfirmed('S151', ' s151 ')).toBe(true)
    expect(deleteConfirmed('', '')).toBe(false)
  })

  it('deleteSendsTheConfirmationAndRefreshesTheList', async () => {
    const fetchStub = answer(200, { statusCode: 200, success: true, message: '', errors: [], data: { code: 'EPHP/1' } })
    vi.stubGlobal('fetch', fetchStub)

    const deleted = await wasfatyStoresApi.delete('EPHP/1', ' ephp/1 ')

    const [url, init] = fetchStub.mock.calls[0] as [string, RequestInit]
    expect(url).toMatch(/WasfatyWeb\/Stores\/EPHP%2F1$/)
    expect(init.method).toBe('DELETE')
    // The code as typed: the door compares it, the page does not rewrite it.
    expect(JSON.parse(String(init.body))).toEqual({ confirm: ' ephp/1 ' })
    expect(deleted).toBe('EPHP/1')

    // Afterwards: every list page is asked again, the deleted login is forgotten, and a "Deleted" toast says so.
    const client = new QueryClient()
    const page = readWasfatyStoreLoginList({ rows: [], page: 1, pageSize: 50, totalCount: 0 })
    client.setQueryData(storeLoginListKey('', 1), page)
    client.setQueryData(storeLoginListKey('eph', 2), page)
    client.setQueryData(storeLoginKey('EPHP/1'), readWasfatyStoreLogin({ storeCode: 'EPHP/1', exists: true, userName: 'u', senderId: 'EPHP/1', passwordSet: true }))
    client.setQueryData(storeLoginKey('S151'), readWasfatyStoreLogin({ storeCode: 'S151', exists: true, userName: 'u', senderId: 's', passwordSet: true }))
    const toast = vi.spyOn(notify, 'success').mockImplementation(() => {})

    storeLoginDeleted(client, ['EPHP/1'], en.delete.done)

    expect(client.getQueryState(storeLoginListKey('', 1))?.isInvalidated).toBe(true)
    expect(client.getQueryState(storeLoginListKey('eph', 2))?.isInvalidated).toBe(true)
    expect(client.getQueryData(storeLoginKey('EPHP/1'))).toBeUndefined()
    expect(client.getQueryData(storeLoginKey('S151'))).toBeDefined()
    expect(client.getQueryState(STORE_LOGIN_LIST_KEY)).toBeUndefined()
    expect(toast).toHaveBeenCalledWith('Deleted')
  })

  it('deleteRefusalIsShown', async () => {
    for (const [code, words] of [
      ['WFL-00005', 'The code typed does not match'],
      ['WFL-00006', 'No Wasfaty login for this code'],
    ] as const) {
      vi.stubGlobal('fetch', refusal(code, words))
      const error = await wasfatyStoresApi.delete('S151', 'S151').catch((e: unknown) => e)
      expect(error).toBeInstanceOf(ApiError)
      expect(loginRefusalCode(error)).toBe(code)

      for (const [lng, locale] of [['en', en], ['ar', ar]] as const) {
        const html = drawWasfaty(createElement(LoginRefusal, { error, ns: NS, titleKey: 'delete.refusedTitle' }), bundles, { lng })
        expect(html).toContain(`data-refusal="${code}"`)
        expect(html).toContain(locale.refusal[code])
        expect(html).toContain(locale.delete.refusedTitle)
      }
    }
    expect(en.refusal['WFL-00005']).not.toBe(en.refusal['WFL-00006'])
  })
})
