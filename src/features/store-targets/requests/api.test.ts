/**
 * oms 1064 — the store target change requests' doors (BackOffice 4978 `StoreTargetRequests*`): each with its own path and
 * body, ids escaped, lists and events never missing, files filed on the request. The network is stubbed at `@/core/api`.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), upload: vi.fn() }))
vi.mock('@/core/api', async (actual) => ({ ...(await actual<typeof import('@/core/api')>()), api }))

const { stApi, stAttachmentTarget } = await import('./api')

beforeEach(() => {
  for (const f of Object.values(api)) f.mockReset()
})

describe('store target requests api', () => {
  it('reads the access answer; missing parts read as none', async () => {
    api.get.mockResolvedValueOnce({ canApprove: true })
    expect(await stApi.reach()).toEqual({ canRaise: false, canApprove: true, canView: false, canViewAll: false, canAnswer: false, stores: [] })
    expect(api.get).toHaveBeenLastCalledWith('StoreTargetRequests/Access')
  })

  it('reads the reasons (the owner’s with the retired), saves one', async () => {
    api.get.mockResolvedValue(null)
    expect(await stApi.reasons()).toEqual([])
    expect(api.get).toHaveBeenLastCalledWith('StoreTargetRequests/Reasons', undefined)
    await stApi.reasons(true)
    expect(api.get).toHaveBeenLastCalledWith('StoreTargetRequests/Reasons', { all: true })
    const body = { code: '', nameEn: 'Flood', nameAr: 'سيول', needsFile: true, beforePublish: true, afterPublish: true, active: true, sortOrder: 30 }
    api.post.mockResolvedValueOnce(body)
    await stApi.saveReason(body)
    expect(api.post).toHaveBeenLastCalledWith('StoreTargetRequests/Reasons', body)
  })

  it('lists with the cut asked (the steps waiting for me); a row without events reads as none', async () => {
    api.get.mockResolvedValueOnce([{ requestId: 'Q1' }])
    expect((await stApi.list({ awaitingMe: true }))[0]).toMatchObject({ requestId: 'Q1', events: [], waitingFor: [], stepLevels: [] })
    expect(api.get).toHaveBeenLastCalledWith('StoreTargetRequests', { awaitingMe: true })
  })

  it('reads one, raises a draft, submits, approves, refuses and declines with a note', async () => {
    api.get.mockResolvedValue({ requestId: 'Q/1' })
    await stApi.get('Q/1')
    expect(api.get).toHaveBeenLastCalledWith('StoreTargetRequests/Q%2F1')
    api.post.mockResolvedValue({ requestId: 'Q1' })
    const body = { store: 'P101', month: '2026-12', from: '2026-12-01', to: '2026-12-31', reason: 'CLOSE_ROAD', note: '' }
    await stApi.raise(body)
    expect(api.post).toHaveBeenLastCalledWith('StoreTargetRequests', body)
    await stApi.submit('Q1')
    expect(api.post).toHaveBeenLastCalledWith('StoreTargetRequests/Q1/Submit', {})
    await stApi.approve('Q1', '')
    expect(api.post).toHaveBeenLastCalledWith('StoreTargetRequests/Q1/Approve', { note: '' })
    await stApi.refuse('Q1', 'Not a closure')
    expect(api.post).toHaveBeenLastCalledWith('StoreTargetRequests/Q1/Refuse', { note: 'Not a closure' })
    await stApi.decline('Q1', 'Already in the target')
    expect(api.post).toHaveBeenLastCalledWith('StoreTargetRequests/Q1/Decline', { note: 'Already in the target' })
  })

  it('files a file on the request: owner kind and category STORE_TARGET_REQ, a supporting document, keyed by the request id', async () => {
    expect(stAttachmentTarget('Q1')).toEqual({ ownerKind: 'STORE_TARGET_REQ', ownerKey: 'Q1', category: 'STORE_TARGET_REQ', kind: 'SUPPORTING_DOCUMENT' })
    api.upload.mockResolvedValueOnce({})
    await stApi.file('Q1', new File(['x'], 'letter.pdf', { type: 'application/pdf' }))
    const [path, form] = api.upload.mock.calls[0] as [string, FormData]
    expect(path).toBe('AttachmentWeb/Upload')
    expect([form.get('OwnerKind'), form.get('OwnerKey'), form.get('Category'), form.get('Kind')]).toEqual(['STORE_TARGET_REQ', 'Q1', 'STORE_TARGET_REQ', 'SUPPORTING_DOCUMENT'])
    expect((form.get('File') as File).name).toBe('letter.pdf')
  })
})
