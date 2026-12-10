/**
 * Review of BackOffice spec 5059 (oms 1084-1086) — the staff-login page never shows or writes back a stale login: an
 * upload forgets every cached login, a delete forgets the login under every spelling it was read by, a login someone else
 * already deleted takes the page back to the list, an emptied last page steps back, Export and the rows wait for the
 * filter's own answer, and a New code that turns out to exist reads as that login, not as "New".
 */
import { createElement } from 'react'
import { QueryClient, type UseQueryResult } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/core/api'
import { readWasfatyStaffLogin, readWasfatyStaffLoginList, type WasfatyLoginList, type WasfatyStaffLoginRow } from '@/core/models/wasfaty-login'
import { notify } from '@/core/services/notify'
import { deleteFoundNothing, emptiedPageTarget } from '@/core/wasfaty/login'
import LoginList from '@/core/wasfaty/LoginList'
import { drawWasfaty, seededWasfaty } from '@/core/wasfaty/test-render'
import en from '@/locales/en/wasfaty-staff.json'
import ar from '@/locales/ar/wasfaty-staff.json'
import commonEn from '@/locales/en/common.json'
import commonAr from '@/locales/ar/common.json'
import { staffLoginDeleted, staffLoginGone, staffLoginKey, staffLoginListKey, staffLoginsUploaded } from './api'
import WasfatyStaffPage from './WasfatyStaffPage'

const NS = 'wasfaty-staff'
const GRANT = ['WasfatyStaff:03']
const bundles = { [NS]: { en, ar }, common: { en: commonEn, ar: commonAr } }

const login = (staffId: string, exists = true) =>
  readWasfatyStaffLogin({ staffId, staffName: 'Huda', exists, clinician: 'CL-1', userName: 'u', passwordSet: exists })
const PAGE = readWasfatyStaffLoginList({
  rows: [{ staffId: 'S151', staffName: 'Huda', clinician: 'CL-1', userName: 'u', passwordSet: true }],
  page: 1,
  pageSize: 50,
  totalCount: 1,
})

/** A cache with three cached logins and two list pages. */
function cache() {
  const client = new QueryClient()
  client.setQueryData(staffLoginListKey('', 1), PAGE)
  client.setQueryData(staffLoginListKey('s1', 2), PAGE)
  client.setQueryData(staffLoginKey('s151'), login('S151'))
  client.setQueryData(staffLoginKey('S151'), login('S151'))
  client.setQueryData(staffLoginKey('S152'), login('S152'))
  return client
}
const listsAskedAgain = (client: QueryClient) => {
  for (const key of [staffLoginListKey('', 1), staffLoginListKey('s1', 2)]) {
    expect(client.getQueryData(key)).toBeDefined()
    expect(client.getQueryState(key)?.isInvalidated).toBe(true)
  }
}

const button = (html: string, testId: string) => new RegExp(`<button[^>]*data-testid="${testId}"[^>]*>`).exec(html)?.[0] ?? ''

afterEach(() => vi.restoreAllMocks())

describe('the staff-login page never works from a stale login (review of spec 5059)', () => {
  it('anApplyForgetsEveryCachedLogin', () => {
    const client = cache()
    staffLoginsUploaded(client)
    // Any login the file touched may have changed: none of them is read from the cache again.
    for (const code of ['s151', 'S151', 'S152']) expect(client.getQueryData(staffLoginKey(code))).toBeUndefined()
    listsAskedAgain(client)
  })

  it('aDeleteForgetsTheLoginUnderEverySpelling', () => {
    const client = cache()
    vi.spyOn(notify, 'success').mockImplementation(() => {})
    // Opened as `s151`, deleted as the door's `S151`: both reads are forgotten, another login's is not.
    staffLoginDeleted(client, ['s151', 'S151'], en.delete.done)
    expect(client.getQueryData(staffLoginKey('s151'))).toBeUndefined()
    expect(client.getQueryData(staffLoginKey('S151'))).toBeUndefined()
    expect(client.getQueryData(staffLoginKey('S152'))).toBeDefined()
    listsAskedAgain(client)
  })

  it('aLoginAlreadyDeletedTakesThePageBackToTheList', () => {
    const refusal = (code: string) => new ApiError('business', code, 400, [{ errorCode: code, errorMessage: code, internalErrorCode: '' }])
    expect(deleteFoundNothing(refusal('WFL-00006'))).toBe(true)
    expect(deleteFoundNothing(refusal('WFL-00005'))).toBe(false)
    expect(deleteFoundNothing(new Error('network'))).toBe(false)

    const client = cache()
    const info = vi.spyOn(notify, 'info').mockImplementation(() => {})
    staffLoginGone(client, 'S151', en.refusal['WFL-00006'])
    expect(client.getQueryData(staffLoginKey('S151'))).toBeUndefined()
    expect(client.getQueryData(staffLoginKey('S152'))).toBeDefined()
    listsAskedAgain(client)
    expect(info).toHaveBeenCalledWith(en.refusal['WFL-00006'])
  })

  it('anEmptiedLastPageStepsBack', () => {
    // The only row of page 3 deleted: 100 logins left make 2 pages.
    expect(emptiedPageTarget({ page: 3, rows: [], pageSize: 50, totalCount: 100 })).toBe(2)
    // A page with rows, the first page, or no login at all stays where it is.
    expect(emptiedPageTarget({ page: 3, rows: [{}], pageSize: 50, totalCount: 101 })).toBeNull()
    expect(emptiedPageTarget({ page: 1, rows: [], pageSize: 50, totalCount: 0 })).toBeNull()
    expect(emptiedPageTarget({ page: 2, rows: [], pageSize: 50, totalCount: 0 })).toBeNull()
  })

  it('exportWaitsForTheFiltersOwnAnswer', () => {
    const draw = (isPlaceholderData: boolean) =>
      drawWasfaty(
        createElement(LoginList<WasfatyStaffLoginRow>, {
          ns: NS,
          testId: 'staff-logins',
          filter: 'new-filter',
          list: { status: 'success', data: PAGE, isPlaceholderData, isFetching: isPlaceholderData } as unknown as UseQueryResult<
            WasfatyLoginList<WasfatyStaffLoginRow>
          >,
          columns: [{ key: 'staffId', cell: (r) => r.staffId }],
          codeOf: (r) => r.staffId,
          hrefOf: (r) => `?code=${r.staffId}`,
          passwordSetOf: (r) => r.passwordSet,
          onFilter: () => {},
          onPage: () => {},
          onNew: () => {},
          onExport: () => {},
          exporting: false,
        }),
        bundles,
      )
    // The last filter's rows still show while the new one is asked: Export (already the new filter's) waits, the rows dim.
    const waiting = draw(true)
    expect(button(waiting, 'staff-logins-export')).toMatch(/ disabled=""/)
    expect(waiting).toMatch(/data-testid="staff-logins-table"[^>]*data-stale="true"/)
    const answered = draw(false)
    expect(button(answered, 'staff-logins-export')).not.toMatch(/ disabled=""/)
    expect(answered).not.toContain('data-stale="true"')
  })

  it('aNewCodeThatExistsReadsAsThatLogin', () => {
    const draw = (exists: boolean) =>
      drawWasfaty(createElement(WasfatyStaffPage), bundles, {
        client: seededWasfaty(GRANT, [[staffLoginKey('S151'), login('S151', exists)]]),
        url: '/?code=S151&new=1',
      })
    const submit = (html: string) => /<button[^>]*data-testid="staff-login-search-submit"[^>]*>[\s\S]*?<\/button>/.exec(html)?.[0] ?? ''
    const found = draw(true)
    expect(found).not.toContain(en.new.title)
    expect(submit(found)).toContain(en.search.submit)
    expect(submit(found)).not.toContain(en.new.check)
    const fresh = draw(false)
    expect(fresh).toContain(en.new.title)
    expect(submit(fresh)).toContain(en.new.check)
  })
})
