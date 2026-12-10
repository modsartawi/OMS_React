/**
 * Oms 1086 (BackOffice spec 5059, doors 5064 `POST WasfatyWeb/Staff/Upload/Preview|Apply`, `GET …/Upload/Template`) —
 * the staff logins are uploaded from an Excel file: Preview shows every row's outcome (new / update / unchanged /
 * refused), its reason and whether its password is set or kept, with a count per outcome; Apply sends the SAME file and
 * the preview's hash; the refused rows download as an xlsx built in the browser, with a reason column and no password.
 * 🔑 The file lives in the page's memory only — never in the address, never in local storage.
 */
import { createElement } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/core/api'
import { readWasfatyUploadResult } from '@/core/models/wasfaty-login'
import { applyRequest, canApplyUpload, EMPTY_UPLOAD, refusedRowsSheet, uploadReducer, type UploadState } from '@/core/wasfaty/login-upload'
import LoginUploadPanel from '@/core/wasfaty/LoginUploadPanel'
import { drawWasfaty, seededWasfaty } from '@/core/wasfaty/test-render'
import en from '@/locales/en/wasfaty-staff.json'
import ar from '@/locales/ar/wasfaty-staff.json'
import { staffLoginListKey, STAFF_UPLOAD_COLUMNS, wasfatyStaffApi } from './api'
import WasfatyStaffPage from './WasfatyStaffPage'

const NS = 'wasfaty-staff'
const GRANT = ['WasfatyStaff:03']
const bundles = { [NS]: { en, ar } }

const SHA = 'a'.repeat(64)
/** Four rows, one per outcome; the wire sneaks a password onto one — it must never reach the page. */
const PREVIEW = readWasfatyUploadResult({
  sha256: SHA,
  uploadId: null,
  rows: [
    { row: 2, code: 'E101', userName: 'nurse.101', clinician: 'CL-1', outcome: 'new', password: 'set', errorCode: '', message: '' },
    { row: 3, code: 'E102', userName: 'nurse.102', clinician: 'CL-2', outcome: 'update', password: 'kept', errorCode: '', message: '', passwordValue: 'LEAK-1' },
    { row: 4, code: 'E103', userName: 'nurse.103', clinician: 'CL-3', outcome: 'unchanged', password: 'kept', errorCode: '', message: '' },
    { row: 6, code: 'E999', userName: 'nobody', clinician: 'CL-9', outcome: 'refused', password: 'set', errorCode: 'WFL-00003', message: 'Wrong Staff Id' },
    { row: 7, code: 'E101', userName: 'again', clinician: 'CL-1', outcome: 'refused', password: 'kept', errorCode: 'WFL-00009', message: 'This code is already on row 2' },
  ],
  counts: { new: 1, update: 1, unchanged: 1, refused: 2 },
})

const xlsx = (name = 'logins.xlsx', body = 'PK-bytes') =>
  new File([body], name, { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })

const panel = (state: UploadState, extra: Record<string, unknown> = {}, lng: 'en' | 'ar' = 'en') =>
  drawWasfaty(
    createElement(LoginUploadPanel, {
      ns: NS,
      testId: 'staff-upload',
      state,
      onPick: () => {},
      onPreview: () => {},
      onApply: () => {},
      onTemplate: () => {},
      onDownloadRefused: () => {},
      onClose: () => {},
      previewing: false,
      applying: false,
      templating: false,
      error: null,
      ...extra,
    }),
    bundles,
    { lng },
  )

const ok = (data: unknown) =>
  vi.fn().mockResolvedValue({
    status: 200,
    ok: true,
    headers: new Headers(),
    json: async () => ({ statusCode: 200, success: true, message: '', errors: [], data }),
  } as unknown as Response)

const tag = (html: string, testId: string) => new RegExp(`<button[^>]*data-testid="${testId}"[^>]*>`).exec(html)?.[0] ?? ''
const isDisabled = (t: string) => / disabled=""/.test(t)
const rowTag = (html: string, row: number) => new RegExp(`<tr[^>]*data-upload-row="${row}"[^>]*>[\\s\\S]*?</tr>`).exec(html)?.[0] ?? ''

afterEach(() => vi.unstubAllGlobals())

describe('uploading staff logins (oms 1086)', () => {
  it('previewShowsEachOutcomeAndNoPassword', async () => {
    // The preview door gets the picked file as the multipart `file`, and nothing else.
    const fetchStub = ok({ ...PREVIEW, rows: PREVIEW.rows })
    vi.stubGlobal('fetch', fetchStub)
    const file = xlsx()
    const answer = await wasfatyStaffApi.previewUpload(file)
    const [url, init] = fetchStub.mock.calls[0] as [string, RequestInit]
    expect(url).toMatch(/WasfatyWeb\/Staff\/Upload\/Preview$/)
    expect(init.method).toBe('POST')
    const form = init.body as FormData
    expect(form).toBeInstanceOf(FormData)
    expect([...form.keys()]).toEqual(['file'])
    expect(answer.sha256).toBe(SHA)

    // The reader keeps only the agreed fields: no password value can reach the page or the cache.
    expect(JSON.stringify(PREVIEW)).not.toContain('LEAK-1')

    const previewed = uploadReducer(uploadReducer(EMPTY_UPLOAD, { type: 'pick', file }), { type: 'previewed', file, answer: PREVIEW })
    for (const [lng, locale] of [['en', en], ['ar', ar]] as const) {
      const html = panel(previewed, {}, lng)
      // A count per outcome.
      expect(html).toMatch(/data-testid="staff-upload-count-new"[^>]*><bdi dir="ltr"[^>]*>1</)
      expect(html).toMatch(/data-testid="staff-upload-count-update"[^>]*><bdi dir="ltr"[^>]*>1</)
      expect(html).toMatch(/data-testid="staff-upload-count-unchanged"[^>]*><bdi dir="ltr"[^>]*>1</)
      expect(html).toMatch(/data-testid="staff-upload-count-refused"[^>]*><bdi dir="ltr"[^>]*>2</)
      // Each row: its number, its code, its outcome badge, its password set / kept.
      for (const [row, code, outcome, password] of [
        [2, 'E101', 'new', 'set'],
        [3, 'E102', 'update', 'kept'],
        [4, 'E103', 'unchanged', 'kept'],
        [6, 'E999', 'refused', 'set'],
      ] as const) {
        const tr = rowTag(html, row)
        expect(tr).toContain(code)
        expect(tr).toContain(`data-outcome="${outcome}"`)
        expect(tr).toContain(locale.upload.outcome[outcome])
        expect(tr).toContain(`data-password="${password}"`)
        expect(tr).toContain(locale.upload.password[password])
      }
      // A refused row says why, in the page's words; the duplicate names the earlier row.
      expect(rowTag(html, 6)).toContain(locale.upload.reason['WFL-00003'])
      expect(rowTag(html, 7)).toContain('data-reason="WFL-00009"')
      expect(rowTag(html, 7)).toMatch(/⁨2⁩/)
      // Never a password.
      expect(html).not.toContain('LEAK-1')
    }

    // Apply N rows: only the new and the changed rows are written.
    const html = panel(previewed)
    expect(isDisabled(tag(html, 'staff-upload-apply'))).toBe(false)
    expect(html).toContain('Apply ⁨2⁩ rows')
  })

  it('applySendsTheSameFileAndHash', async () => {
    const file = xlsx()
    const picked = uploadReducer(EMPTY_UPLOAD, { type: 'pick', file })
    // Nothing to apply before a preview.
    expect(canApplyUpload(picked)).toBe(false)
    expect(isDisabled(tag(panel(picked), 'staff-upload-apply'))).toBe(true)

    const previewed = uploadReducer(picked, { type: 'previewed', file, answer: PREVIEW })
    expect(canApplyUpload(previewed)).toBe(true)
    // The apply carries the very File object picked, and the hash of ITS preview.
    const request = applyRequest(previewed)
    expect(request?.file).toBe(file)
    expect(request?.sha256).toBe(SHA)

    // A preview of a file picked before another one is dropped: its hash never rides with the newer file.
    const other = xlsx('other.xlsx', 'PK-other')
    const repicked = uploadReducer(picked, { type: 'pick', file: other })
    expect(uploadReducer(repicked, { type: 'previewed', file, answer: PREVIEW }).preview).toBeNull()
    expect(applyRequest(uploadReducer(previewed, { type: 'pick', file: other }))).toBeNull()

    // The door gets the file and the sha256, as multipart fields.
    const fetchStub = ok({ ...PREVIEW, uploadId: '01JFZ0000000000000000000AB' })
    vi.stubGlobal('fetch', fetchStub)
    const result = await wasfatyStaffApi.applyUpload(request!.file, request!.sha256)
    const [url, init] = fetchStub.mock.calls[0] as [string, RequestInit]
    expect(url).toMatch(/WasfatyWeb\/Staff\/Upload\/Apply$/)
    expect(init.method).toBe('POST')
    const form = init.body as FormData
    expect(form.get('sha256')).toBe(SHA)
    const sent = form.get('file') as File
    expect(sent.name).toBe('logins.xlsx')
    expect(await sent.text()).toBe('PK-bytes')
    expect(result.uploadId).toBe('01JFZ0000000000000000000AB')

    // Applied: the per-row result shows, and Apply is off until the next preview.
    const applied = uploadReducer(previewed, { type: 'applied', file, result })
    expect(canApplyUpload(applied)).toBe(false)
    const html = panel(applied)
    expect(html).toContain('data-upload-answer="applied"')
    expect(isDisabled(tag(html, 'staff-upload-apply'))).toBe(true)
    expect(rowTag(html, 2)).toContain('data-outcome="new"')

    // A stale preview (the file changed) is refused in the page's words.
    const stale = new ApiError('business', 'changed', 400, [{ errorCode: 'WFL-00008', errorMessage: 'The file changed since the preview', internalErrorCode: '' }])
    const refused = panel(previewed, { error: stale })
    expect(refused).toContain('data-refusal="WFL-00008"')
    expect(refused).toContain(en.upload.refusal['WFL-00008'])

    // The list carries Upload; the panel is page state, so the file never reaches the address.
    const page = drawWasfaty(createElement(WasfatyStaffPage), bundles, {
      client: seededWasfaty(GRANT, [[staffLoginListKey('', 1), { rows: [], page: 1, pageSize: 50, totalCount: 0 }]]),
    })
    expect(page).toContain('data-testid="staff-upload-open"')
    expect(page).toContain(en.upload.open)
  })

  it('refusedRowsDownloadHasNoPasswordColumn', () => {
    const reason = (code: string) => `why ${code}`
    const sheet = refusedRowsSheet(PREVIEW, STAFF_UPLOAD_COLUMNS, (k) => (k === 'row' ? 'Row' : 'Reason'), (row) => reason(row.errorCode))
    // The template's columns, minus the password, plus the row number and a reason.
    expect(sheet.header).toEqual(['Row', 'StaffId', 'Clinician', 'UserName', 'Reason'])
    expect(sheet.header.some((h) => /password/i.test(h))).toBe(false)
    // Only the refused rows, their normalised values.
    expect(sheet.body).toEqual([
      ['6', 'E999', 'CL-9', 'nobody', 'why WFL-00003'],
      ['7', 'E101', 'CL-1', 'again', 'why WFL-00009'],
    ])
    // Nothing of the password, not even whether one was set.
    const cells = sheet.body.flat()
    expect(cells).not.toContain('set')
    expect(cells).not.toContain('kept')
    expect(cells.join()).not.toContain('LEAK-1')

    // The download is offered only when there is a refused row.
    const file = xlsx()
    const previewed = uploadReducer(uploadReducer(EMPTY_UPLOAD, { type: 'pick', file }), { type: 'previewed', file, answer: PREVIEW })
    expect(isDisabled(tag(panel(previewed), 'staff-upload-refused'))).toBe(false)
    const clean = readWasfatyUploadResult({ ...PREVIEW, rows: PREVIEW.rows.slice(0, 3), counts: { new: 1, update: 1, unchanged: 1, refused: 0 } })
    expect(panel(uploadReducer(previewed, { type: 'previewed', file, answer: clean }))).not.toContain('data-testid="staff-upload-refused"')
  })

  it('the template comes from the server', async () => {
    const blob = new Blob(['PK'])
    const fetchStub = vi.fn().mockResolvedValue({
      status: 200,
      ok: true,
      headers: new Headers({ 'Content-Disposition': 'attachment; filename=wasfaty-staff-logins-upload.xlsx' }),
      blob: async () => blob,
    } as unknown as Response)
    vi.stubGlobal('fetch', fetchStub)
    const got = await wasfatyStaffApi.uploadTemplate()
    expect((fetchStub.mock.calls[0] as [string])[0]).toMatch(/WasfatyWeb\/Staff\/Upload\/Template$/)
    expect(got.fileName).toBe('wasfaty-staff-logins-upload.xlsx')
  })
})
