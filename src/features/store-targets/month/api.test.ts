/**
 * oms 1063 — the store targets month's doors (BackOffice 4975-4977 `StoreTargets/*`): each with its own path and body, the
 * month and store escaped, a month without a draft (STT-012) read as none, lists never missing. The network is stubbed at
 * `@/core/api`.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/core/api'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), upload: vi.fn() }))
vi.mock('@/core/api', async (actual) => ({ ...(await actual<typeof import('@/core/api')>()), api }))

const { smApi } = await import('./api')

const refused = (code: string) => new ApiError('business', code, 400, [{ errorCode: code, internalErrorCode: '', errorMessage: code }])

beforeEach(() => {
  for (const f of Object.values(api)) f.mockReset()
})

describe('store targets month api', () => {
  it('reads the access answer (the publish switch with it); missing parts read as no', async () => {
    api.get.mockResolvedValueOnce({ canMaintain: true })
    expect(await smApi.reach()).toEqual({ canMaintain: true, canViewAll: false, canPublish: false })
    expect(api.get).toHaveBeenLastCalledWith('StoreTargets/Access')
  })

  it('loads the workbook as the multipart field `file` into the month’s draft', async () => {
    api.upload.mockResolvedValueOnce({ rowsLoaded: 2 })
    await smApi.load('2026-12', new File(['x'], 'dec.xlsx'))
    const [path, form] = api.upload.mock.calls[0] as [string, FormData]
    expect(path).toBe('StoreTargets/2026-12/Draft')
    expect((form.get('file') as File).name).toBe('dec.xlsx')
  })

  it('a month without a draft reads as none; another refusal stays one', async () => {
    api.get.mockRejectedValueOnce(refused('STT-012'))
    expect(await smApi.draft('2026-12')).toBeNull()
    api.get.mockRejectedValueOnce(refused('STT-012'))
    expect(await smApi.checks('2026-12')).toBeNull()
    api.get.mockRejectedValueOnce(refused('STT-012'))
    expect(await smApi.compare('2026-12')).toBeNull()
    api.get.mockRejectedValueOnce(refused('STT-001'))
    await expect(smApi.compare('2026-12')).rejects.toBeInstanceOf(ApiError)
  })

  it('accepts a check’s warnings with a note, publishes, corrects with the request it answers', async () => {
    api.post.mockResolvedValue({ warnings: null })
    expect((await smApi.accept('2026-12', { code: 'STT-103', stores: ['P101'], note: 'seen' })).warnings).toEqual([])
    expect(api.post).toHaveBeenLastCalledWith('StoreTargets/2026-12/Checks/Accept', { code: 'STT-103', stores: ['P101'], note: 'seen' })
    await smApi.publish('2026-12')
    expect(api.post).toHaveBeenLastCalledWith('StoreTargets/2026-12/Publish', {})
    const body = { store: 'P101', figures: { TSAmount: 1250.125 }, reason: 'OTHER', note: '', requestId: 'Q1', acceptWarnings: false }
    await smApi.correct('2026-12', body)
    expect(api.post).toHaveBeenLastCalledWith('StoreTargets/2026-12/Corrections', body)
  })

  it('reads a store’s month (escaped), the corrections by area, the totals, my stores and the reasons', async () => {
    api.get.mockResolvedValue({})
    expect(await smApi.storeMonth('2026-12', 'P/1')).toMatchObject({ current: {}, versions: [], corrections: [] })
    expect(api.get).toHaveBeenLastCalledWith('StoreTargets/2026-12/Stores/P%2F1')
    expect((await smApi.corrections('2026-12', 'R1')).areas).toEqual([])
    expect(api.get).toHaveBeenLastCalledWith('StoreTargets/2026-12/Corrections', { area: 'R1' })
    await smApi.corrections('2026-12', '')
    expect(api.get).toHaveBeenLastCalledWith('StoreTargets/2026-12/Corrections', undefined)
    await smApi.totals('2026-12')
    expect(api.get).toHaveBeenLastCalledWith('StoreTargets/2026-12/Totals')
    api.get.mockResolvedValueOnce([{ storeCode: 'P101' }])
    expect((await smApi.mine('2026-12'))[0]).toMatchObject({ payments: {}, categories: {}, amounts: {} })
    expect(api.get).toHaveBeenLastCalledWith('StoreTargets/2026-12/Mine')
    api.get.mockResolvedValueOnce(null)
    expect(await smApi.reasons()).toEqual([])
    expect(api.get).toHaveBeenLastCalledWith('StoreTargetRequests/Reasons')
  })
})
