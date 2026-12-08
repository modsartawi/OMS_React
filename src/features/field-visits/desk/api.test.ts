/**
 * oms 1062 — the desktop doors (BackOffice 4968, 4970, 4971, 4972): each with its own path, params and body, ids escaped,
 * lists never missing, and the menu's desktop leaves offered off Access. The network is stubbed at `@/core/api`.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), del: vi.fn(), upload: vi.fn(), blob: vi.fn() }))
vi.mock('@/core/api', async (actual) => ({ ...(await actual<typeof import('@/core/api')>()), api }))

const { deskApi } = await import('./api')
const { FIELD_VISIT_CHECKLIST_OFFER, FIELD_VISIT_PLAN_OFFER, FIELD_VISIT_VIEW_OFFER } = await import('@/core/field-visits/access')
const { ApiError } = await import('@/core/api')

beforeEach(() => {
  for (const f of Object.values(api)) f.mockReset()
})

describe('the plan doors (4971)', () => {
  it('planned against done, the visitors, the activities and their types', async () => {
    api.get.mockResolvedValue(null)
    expect(await deskApi.planDone('sup 1', '2026-12')).toEqual({ visitor: '', month: '2026-12', planned: 0, done: [], notVisited: [], ahead: [], unplanned: [] })
    expect(api.get).toHaveBeenLastCalledWith('FieldVisits/Plan/Done', { visitor: 'sup 1', month: '2026-12' })
    expect(await deskApi.visitors('2026-12')).toEqual([])
    expect(api.get).toHaveBeenLastCalledWith('FieldVisits/Plan/Visitors', { month: '2026-12' })
    expect(await deskApi.activities('', '2026-12')).toEqual([])
    expect(api.get).toHaveBeenLastCalledWith('FieldVisits/Activities', { visitor: '', month: '2026-12' })
    expect(await deskApi.activityTypes()).toEqual([])
    expect(api.get).toHaveBeenLastCalledWith('FieldVisits/ActivityTypes')
    expect(await deskApi.notVisited('North')).toEqual([])
    expect(api.get).toHaveBeenLastCalledWith('FieldVisits/NotVisited', { area: 'North' })
  })

  it('adds, takes out and copies; a day goes as the local day, never UTC', async () => {
    await deskApi.addPlan('2026-12-20', 'P101')
    expect(api.post).toHaveBeenLastCalledWith('FieldVisits/Plan', { day: '2026-12-20T00:00:00', store: 'P101' })
    await deskApi.removePlan('PL/1')
    expect(api.del).toHaveBeenLastCalledWith('FieldVisits/Plan/PL%2F1')
    api.post.mockResolvedValueOnce({ added: 3 })
    expect(await deskApi.copyPlan('2026-11', '2026-12')).toEqual({ added: 3, alreadyPlanned: 0, dropped: [] })
    expect(api.post).toHaveBeenLastCalledWith('FieldVisits/Plan/Copy', { from: '2026-11', to: '2026-12' })
    await deskApi.addActivity({ day: '2026-12-09', typeCode: 'MEETING', hours: 2.5, note: 'Area meeting' })
    expect(api.post).toHaveBeenLastCalledWith('FieldVisits/Activities', { day: '2026-12-09T00:00:00', typeCode: 'MEETING', hours: 2.5, note: 'Area meeting' })
    await deskApi.removeActivity('A1')
    expect(api.del).toHaveBeenLastCalledWith('FieldVisits/Activities/A1')
  })
})

describe('the reads (4970, 4972)', () => {
  it('scores, a store’s history and open points, an area’s open points', async () => {
    api.get.mockResolvedValue(null)
    await deskApi.scores({ by: 'section', from: '2026-09-01', to: '2026-12-08', area: 'North' })
    expect(api.get).toHaveBeenLastCalledWith('FieldVisits/Scores', { by: 'section', from: '2026-09-01', to: '2026-12-08', area: 'North' })
    await deskApi.history('P 101', { from: '', to: '' })
    expect(api.get).toHaveBeenLastCalledWith('FieldVisits/Stores/P%20101/History', { from: '', to: '' })
    expect(await deskApi.storePoints('P101')).toEqual([])
    expect(api.get).toHaveBeenLastCalledWith('FieldVisits/OpenPoints', { store: 'P101' })
    expect(await deskApi.areaPoints('', 'visits')).toEqual([])
    expect(api.get).toHaveBeenLastCalledWith('FieldVisits/OpenPoints/Area', { area: '', order: 'visits' })
    await deskApi.visit('V1')
    expect(api.get).toHaveBeenLastCalledWith('FieldVisits/V1')
  })

  it('the store marks a point done: the photo first (resized, on the point), then the note with its id', async () => {
    api.upload.mockResolvedValueOnce({ attachmentId: 'AT1', itemKey: '' })
    expect(await deskApi.pointPhoto('PT1', { file: new Blob(['x']), fileName: 'done.jpg', clientRequestId: 'R1' })).toEqual({ attachmentId: 'AT1', itemKey: '' })
    const [path, form] = api.upload.mock.lastCall as [string, FormData]
    expect(path).toBe('FieldVisits/OpenPoints/PT1/Photo')
    expect(form.get('clientRequestId')).toBe('R1')
    await deskApi.pointDone('PT1', 'Moved to the middle shelf', 'AT1')
    expect(api.post).toHaveBeenLastCalledWith('FieldVisits/OpenPoints/PT1/Done', { note: 'Moved to the middle shelf', photoId: 'AT1' })
  })
})

describe('the checklist doors (4968)', () => {
  it('reads, opens a version, sends one change, imports a file', async () => {
    api.get.mockResolvedValueOnce(null)
    expect(await deskApi.checklist()).toEqual({ version: null, versions: [] })
    expect(api.get).toHaveBeenLastCalledWith('FieldVisitsChecklist')
    await deskApi.checklistVersion('CV 2')
    expect(api.get).toHaveBeenLastCalledWith('FieldVisitsChecklist/Versions/CV%202')
    const change = { baseVersionId: 'CV3', note: '', item: { itemKey: 'I1', isCompulsory: true } }
    await deskApi.change(change)
    expect(api.post).toHaveBeenLastCalledWith('FieldVisitsChecklist/Changes', change)
    await deskApi.importChecklist(new File(['a,b'], 'checklist.csv'))
    const [path, form] = api.upload.mock.lastCall as [string, FormData]
    expect(path).toBe('FieldVisitsChecklist/Import')
    expect((form.get('file') as File).name).toBe('checklist.csv')
  })
})

describe('the menu’s desktop leaves', () => {
  it('🚩 each offered off Access, none while the switch is off (404)', async () => {
    api.get.mockResolvedValue({ canVisit: false, canView: true, canMaintainChecklist: false })
    expect(await FIELD_VISIT_PLAN_OFFER.queryFn()).toBe(true)
    expect(await FIELD_VISIT_VIEW_OFFER.queryFn()).toBe(true)
    expect(await FIELD_VISIT_CHECKLIST_OFFER.queryFn()).toBe(false)
    api.get.mockResolvedValue({ canVisit: true })
    expect(await FIELD_VISIT_PLAN_OFFER.queryFn()).toBe(true)
    expect(await FIELD_VISIT_VIEW_OFFER.queryFn()).toBe(false)
    api.get.mockRejectedValue(new ApiError('unknown', 'Not found', 404))
    for (const offer of [FIELD_VISIT_PLAN_OFFER, FIELD_VISIT_VIEW_OFFER, FIELD_VISIT_CHECKLIST_OFFER]) await expect(offer.queryFn()).rejects.toThrow()
  })
})
