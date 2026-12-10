/**
 * Oms 1085 (BackOffice spec 5059, door 5063 `DELETE WasfatyWeb/Staff/{staffId} { confirm }`) — an existing staff login
 * is deleted from its form after its code is typed again: the dialog's Delete stays disabled until the typed code matches
 * (trimmed, case-blind, as the door compares it), the confirmation goes in the body, the list refreshes with a "Deleted"
 * toast, and the door's `WFL-00005` / `WFL-00006` refusals show in the page's own words.
 */
import { createElement } from 'react'
import { QueryClient } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/core/api'
import { readWasfatyStaffLogin, readWasfatyStaffLoginList } from '@/core/models/wasfaty-login'
import { notify } from '@/core/services/notify'
import { deleteConfirmed, loginRefusalCode } from '@/core/wasfaty/login'
import LoginDeleteDialog from '@/core/wasfaty/LoginDeleteDialog'
import LoginRefusal from '@/core/wasfaty/LoginRefusal'
import { drawWasfaty, seededWasfaty } from '@/core/wasfaty/test-render'
import en from '@/locales/en/wasfaty-staff.json'
import ar from '@/locales/ar/wasfaty-staff.json'
import { STAFF_LOGIN_LIST_KEY, staffLoginDeleted, staffLoginKey, staffLoginListKey, wasfatyStaffApi } from './api'
import WasfatyStaffPage from './WasfatyStaffPage'

const GRANT = ['WasfatyStaff:03']
const NS = 'wasfaty-staff'
const bundles = { [NS]: { en, ar } }

const draw = (url: string, entries: [readonly unknown[], unknown][] = [], lng: 'en' | 'ar' = 'en') =>
  drawWasfaty(createElement(WasfatyStaffPage), bundles, { client: seededWasfaty(GRANT, entries), url, lng })

const answer = (status: number, body: unknown) =>
  vi.fn().mockResolvedValue({ status, ok: status < 400, headers: new Headers(), json: async () => body } as unknown as Response)

const refusal = (errorCode: string, message: string) =>
  answer(400, { statusCode: 400, success: false, message, errors: [{ errorCode, errorMessage: message, internalErrorCode: '' }], data: null })

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('deleting a staff login (oms 1085)', () => {
  it('deleteNeedsTheCodeTyped', () => {
    // An existing login's form carries Delete; an employee with no login yet has nothing to delete.
    const found = readWasfatyStaffLogin({ staffId: 'E151', staffName: 'هدى', exists: true, clinician: 'CL-1', userName: 'u', passwordSet: true })
    const form = draw('/?code=E151', [[staffLoginKey('E151'), found]])
    expect(form).toContain('data-testid="staff-login-delete"')
    expect(form).toContain(en.delete.open)
    const none = readWasfatyStaffLogin({ staffId: 'E300', staffName: 'سارة', exists: false, clinician: '', userName: '', passwordSet: false })
    expect(draw('/?code=E300&new=1', [[staffLoginKey('E300'), none]])).not.toContain('data-testid="staff-login-delete"')

    // The dialog (the app's Modal, never a browser confirm) asks for the code again; its Delete starts disabled.
    const dialog = drawWasfaty(
      createElement(LoginDeleteDialog, { ns: NS, code: 'E151', open: true, testId: 'staff-login-delete', onClose: () => {}, onDelete: async () => 'E151', onDeleted: () => {}, onGone: () => {} }),
      bundles,
    )
    expect(dialog).toMatch(/<dialog/)
    expect(dialog).toContain(en.delete.title)
    expect(dialog).toContain(en.delete.box)
    expect(/<input[^>]*data-testid="staff-login-delete-typed"[^>]*>/.exec(dialog)?.[0]).toContain('value=""')
    expect(/<button[^>]*data-testid="staff-login-delete-confirm"[^>]*>/.exec(dialog)?.[0]).toMatch(/disabled=""/)

    // It is enabled only by the code itself — trimmed and case-blind, as the door compares it.
    expect(deleteConfirmed('E151', '')).toBe(false)
    expect(deleteConfirmed('E151', 'E15')).toBe(false)
    expect(deleteConfirmed('E151', 'E1511')).toBe(false)
    expect(deleteConfirmed('E151', 'E151')).toBe(true)
    expect(deleteConfirmed('E151', ' e151 ')).toBe(true)
    expect(deleteConfirmed('', '')).toBe(false)
  })

  it('deleteSendsTheConfirmationAndRefreshesTheList', async () => {
    const fetchStub = answer(200, { statusCode: 200, success: true, message: '', errors: [], data: { code: 'E/77' } })
    vi.stubGlobal('fetch', fetchStub)

    const deleted = await wasfatyStaffApi.delete('E/77', ' e/77 ')

    const [url, init] = fetchStub.mock.calls[0] as [string, RequestInit]
    expect(url).toMatch(/WasfatyWeb\/Staff\/E%2F77$/)
    expect(init.method).toBe('DELETE')
    // The code as typed: the door compares it, the page does not rewrite it.
    expect(JSON.parse(String(init.body))).toEqual({ confirm: ' e/77 ' })
    expect(deleted).toBe('E/77')

    // Afterwards: every list page is asked again, the deleted login is forgotten, and a "Deleted" toast says so.
    const client = new QueryClient()
    const page = readWasfatyStaffLoginList({ rows: [], page: 1, pageSize: 50, totalCount: 0 })
    client.setQueryData(staffLoginListKey('', 1), page)
    client.setQueryData(staffLoginListKey('e7', 2), page)
    client.setQueryData(staffLoginKey('E/77'), readWasfatyStaffLogin({ staffId: 'E/77', staffName: '', exists: true, clinician: 'CL-7', userName: 'u', passwordSet: true }))
    client.setQueryData(staffLoginKey('E151'), readWasfatyStaffLogin({ staffId: 'E151', staffName: 'هدى', exists: true, clinician: 'CL-1', userName: 'u', passwordSet: true }))
    const toast = vi.spyOn(notify, 'success').mockImplementation(() => {})

    staffLoginDeleted(client, ['E/77'], en.delete.done)

    expect(client.getQueryState(staffLoginListKey('', 1))?.isInvalidated).toBe(true)
    expect(client.getQueryState(staffLoginListKey('e7', 2))?.isInvalidated).toBe(true)
    expect(client.getQueryData(staffLoginKey('E/77'))).toBeUndefined()
    expect(client.getQueryData(staffLoginKey('E151'))).toBeDefined()
    expect(client.getQueryState(STAFF_LOGIN_LIST_KEY)).toBeUndefined()
    expect(toast).toHaveBeenCalledWith('Deleted')
  })

  it('deleteRefusalIsShown', async () => {
    for (const [code, words] of [
      ['WFL-00005', 'The code typed does not match'],
      ['WFL-00006', 'No Wasfaty login for this code'],
    ] as const) {
      vi.stubGlobal('fetch', refusal(code, words))
      const error = await wasfatyStaffApi.delete('E151', 'E151').catch((e: unknown) => e)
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
