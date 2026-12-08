/**
 * oms 1061 — the visit's doors (BackOffice 4967 / 4969 / 4971): each with its own path and body, ids escaped, lists never
 * missing, and the switch read off Access. The network is stubbed at the `@/core/api` boundary.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), upload: vi.fn() }))
vi.mock('@/core/api', async (actual) => ({ ...(await actual<typeof import('@/core/api')>()), api }))

const { fvApi } = await import('./api')
const { FIELD_VISIT_OFFER } = await import('@/core/field-visits/access')
const { ApiError } = await import('@/core/api')

beforeEach(() => {
  for (const f of Object.values(api)) f.mockReset()
})

describe('field visit doors', () => {
  it('reads access; a missing part reads as no', async () => {
    api.get.mockResolvedValueOnce({ canVisit: true })
    expect(await fvApi.reach()).toEqual({ canVisit: true, canView: false, canMaintainChecklist: false, canReadHr: false, level: '', stores: [] })
    expect(api.get).toHaveBeenLastCalledWith('FieldVisits/Access')
  })

  it('🚩 the menu offers the visit only while Access answers that the reader may visit; a switched-off server (404) hides it', async () => {
    api.get.mockResolvedValueOnce({ canVisit: true, stores: ['P101'] })
    expect(await FIELD_VISIT_OFFER.queryFn()).toBe(true)
    api.get.mockResolvedValueOnce({ canVisit: false, canView: true })
    expect(await FIELD_VISIT_OFFER.queryFn()).toBe(false)
    api.get.mockRejectedValueOnce(new ApiError('unknown', 'Not found', 404))
    await expect(FIELD_VISIT_OFFER.queryFn()).rejects.toBeInstanceOf(ApiError) // a failed offer is no (useVisibleMenu)
  })

  it('lists my stores and my plan of a month', async () => {
    api.get.mockResolvedValue(null)
    expect(await fvApi.stores()).toEqual([])
    expect(api.get).toHaveBeenLastCalledWith('FieldVisits/Stores')
    expect(await fvApi.plan('2026-12')).toEqual([])
    expect(api.get).toHaveBeenLastCalledWith('FieldVisits/Plan', { month: '2026-12' })
  })

  it('starts, reads, answers, sets staff and words, ends — ids escaped', async () => {
    await fvApi.start('P101', 'Monthly check')
    expect(api.post).toHaveBeenLastCalledWith('FieldVisits', { store: 'P101', objective: 'Monthly check' })
    await fvApi.get('V/1')
    expect(api.get).toHaveBeenLastCalledWith('FieldVisits/V%2F1')
    await fvApi.answer('V1', 'IT 7', 3, 'Labels missing')
    expect(api.put).toHaveBeenLastCalledWith('FieldVisits/V1/Answers/IT%207', { score: 3, finding: 'Labels missing' })
    await fvApi.answer('V1', 'IT8', null, '')
    expect(api.put).toHaveBeenLastCalledWith('FieldVisits/V1/Answers/IT8', { score: null, finding: '' })
    await fvApi.staff('V1', [{ job: 'PHARMACIST', count: 2 }])
    expect(api.put).toHaveBeenLastCalledWith('FieldVisits/V1/Staff', [{ job: 'PHARMACIST', count: 2 }])
    await fvApi.words('V1', 'Monthly check', 'Met the pharmacist in charge')
    expect(api.put).toHaveBeenLastCalledWith('FieldVisits/V1', { objective: 'Monthly check', notes: 'Met the pharmacist in charge' })
    await fvApi.end('V1', 'All good')
    expect(api.post).toHaveBeenLastCalledWith('FieldVisits/V1/End', { notes: 'All good' })
  })

  it('files a photo as the multipart form the door reads', async () => {
    await fvApi.photo('V1', { file: new Blob(['j'], { type: 'image/jpeg' }), fileName: 'p.jpg', itemKey: 'IT7', clientRequestId: 'c1' })
    const [path, form] = api.upload.mock.calls[0]
    expect(path).toBe('FieldVisits/V1/Photos')
    expect((form as FormData).get('itemKey')).toBe('IT7')
    expect(((form as FormData).get('file') as File).type).toBe('image/jpeg')
  })
})
