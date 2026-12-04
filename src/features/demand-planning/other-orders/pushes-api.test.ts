/**
 * oms 1036 — the Pushes page's server calls (BackOffice 4740 / 4741 / 4744 `DemandPlanning/Pushes*`): each door with its own
 * path, every answer read with its lists never missing. The network is stubbed at the `@/core/api` boundary.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), del: vi.fn(), blob: vi.fn(), upload: vi.fn() }))
vi.mock('@/core/api', async (actual) => ({ ...(await actual<typeof import('@/core/api')>()), api }))

const { pushesApi } = await import('./pushes-api')

const body = {
  name: 'Launch',
  warehouse: 'C200',
  storageLocation: '',
  reason: '',
  basis: 'Lines',
  lines: [{ store: 'S1', item: '1', qty: 2 }],
  rule: null,
  guards: null,
  shelfMaximums: [],
}

beforeEach(() => {
  for (const f of Object.values(api)) f.mockReset()
})

describe('pushes api', () => {
  it('lists plans with the page’s filters; an empty answer reads as no plans', async () => {
    api.get.mockResolvedValueOnce({ total: 1, page: 1, pageSize: 200, plans: [{ pushPlanId: 'P' }] })
    const page = await pushesApi.list({ state: 'Draft', warehouse: 'C200' })
    expect(api.get).toHaveBeenCalledWith('DemandPlanning/Pushes', { state: 'Draft', warehouse: 'C200', page: 1, pageSize: 200 })
    expect(page.plans[0]).toMatchObject({ items: [], stores: [], guardsOff: [] })
    api.get.mockResolvedValueOnce(null)
    expect((await pushesApi.list({ state: '', warehouse: '' })).plans).toEqual([])
  })

  it('reads one plan (its id escaped), each store’s lines never missing', async () => {
    api.get.mockResolvedValueOnce({ pushPlanId: 'P/1', stores: [{ store: 'S1' }] })
    expect((await pushesApi.one('P/1')).stores[0].lines).toEqual([])
    expect(api.get).toHaveBeenCalledWith('DemandPlanning/Pushes/P%2F1')
  })

  it('reads the matrix and the access answer', async () => {
    api.get.mockResolvedValueOnce({ copy: null })
    expect(await pushesApi.matrix()).toEqual({ copy: null, clusters: [1, 2, 3, 4, 5, 6], regions: [] })
    expect(api.get).toHaveBeenLastCalledWith('DemandPlanning/Pushes/Matrix')
  })

  it('previews (nothing saved), saves, changes, approves and cancels at their own doors', async () => {
    api.post.mockResolvedValue({ lines: [] })
    api.put.mockResolvedValue({ pushPlanId: 'P' })
    expect((await pushesApi.resolve(body)).checks).toEqual([])
    expect(api.post).toHaveBeenLastCalledWith('DemandPlanning/Pushes/Resolve', body)
    await pushesApi.create(body)
    expect(api.post).toHaveBeenLastCalledWith('DemandPlanning/Pushes', body)
    await pushesApi.update('P', body)
    expect(api.put).toHaveBeenLastCalledWith('DemandPlanning/Pushes/P', body)
    await pushesApi.approve('P')
    expect(api.post).toHaveBeenLastCalledWith('DemandPlanning/Pushes/P/Approve', {})
    await pushesApi.cancel('P')
    expect(api.post).toHaveBeenLastCalledWith('DemandPlanning/Pushes/P/Cancel', {})
  })

  it('uploads the file as multipart `file`, and fetches the template', async () => {
    api.upload.mockResolvedValueOnce({ lines: [{ store: 'S1', item: '1', qty: 2 }] })
    const file = new File(['x'], 'plan.xlsx')
    const read = await pushesApi.upload(file)
    expect(read.lines).toHaveLength(1)
    const [path, form] = api.upload.mock.calls[0]
    expect(path).toBe('DemandPlanning/Pushes/Upload')
    expect((form as FormData).get('file')).toBe(file)
    api.blob.mockResolvedValueOnce({ blob: new Blob(), filename: null })
    await pushesApi.template()
    expect(api.blob).toHaveBeenCalledWith('DemandPlanning/Pushes/Template')
  })

  it('lists the measured pushes with their filters', async () => {
    api.get.mockResolvedValueOnce({ total: 0, threshold: 0.5, status: 'done', plans: null })
    const page = await pushesApi.measures({ warehouse: 'C200', reading: 'Sold' })
    expect(api.get).toHaveBeenCalledWith('DemandPlanning/Pushes/Measures', { warehouse: 'C200', reading: 'Sold', page: 1, pageSize: 200 })
    expect(page).toMatchObject({ plans: [], threshold: 0.5, status: 'done', error: '' })
  })
})
