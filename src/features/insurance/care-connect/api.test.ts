/**
 * Ticket 4569 (BackOffice spec 4563) — the Care Connect doors at the `@/core/api` boundary, matched to 4568 as built:
 * the paths, the query, the settings body, what is refused before any call, and what of each answer is kept.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn(), post: vi.fn() }))
vi.mock('@/core/api', async (actual) => ({ ...(await actual<typeof import('@/core/api')>()), api }))

const { careConnectApi, AgingNotSentError } = await import('./api')
const { agingProblem, agingBody } = await import('./settings')

const SETTINGS = { agingDays: 3, defaultAgingDays: 3, min: 1, max: 30, updatedBy: '', updatedAt: null, changes: [] }

beforeEach(() => {
  api.get.mockReset()
  api.put.mockReset().mockResolvedValue({ ...SETTINGS, agingDays: 5 })
})

describe('the list', () => {
  it('GET CareConnectSupport/List with 4568’s query names; extras dropped, a missing field read empty', async () => {
    api.get.mockResolvedValue({
      from: '2026-11-01T00:00:00',
      to: '2026-11-30T00:00:00',
      page: 1,
      pageSize: 50,
      total: 1,
      agingDays: 3,
      counts: { needsAttention: 1, refuseGuard: 1, lineDiffers: 0, returnInProgress: 0, notInvoiced: 0, all: 7 },
      rows: [{ documentNo: '1006358459', erxOrderNo: 'ERX-220931', memberId: 'BP-6620194', mobile: '•••••••412', storeCode: 'P077', placedAt: '2026-11-28T09:14:00', status: 'HELD', lines: 3, reasons: ['REFUSE_GUARD'], patientName: 'never kept' }],
    })
    const page = await careConnectApi.list({ view: 'attention', reason: 'REFUSE_GUARD', search: '', page: 1, pageSize: 50 })
    expect(api.get).toHaveBeenCalledWith('CareConnectSupport/List', { view: 'attention', reason: 'REFUSE_GUARD', search: '', page: 1, pageSize: 50 })
    expect(page.rows[0]).toEqual({
      documentNo: '1006358459',
      erxOrderNo: 'ERX-220931',
      memberId: 'BP-6620194',
      mobile: '•••••••412',
      storeCode: 'P077',
      placedAt: '2026-11-28T09:14:00',
      status: 'HELD',
      lines: 3,
      invoiceNo: '',
      reasons: ['REFUSE_GUARD'],
    })
    expect(page.counts.all).toBe(7)
  })

  it('a bare answer is an empty page, never a throw', async () => {
    api.get.mockResolvedValue(null)
    const page = await careConnectApi.list({})
    expect(page.rows).toEqual([])
    expect(page.counts.needsAttention).toBe(0)
  })
})

describe('a case', () => {
  it('a section the server could not read keeps its refusal: documentsUnavailable, guards.unavailable (code review)', async () => {
    const docs = { code: 'DOCUMENTS_READ_FAILED', english: 'Documents could not be read', arabic: 'تعذرت قراءة المستندات' }
    const grd = { code: 'GUARDS_READ_FAILED', english: 'Guards could not be read', arabic: 'تعذرت قراءة الضوابط' }
    api.get.mockResolvedValue({ documentNo: '1006358459', documentsUnavailable: docs, guards: { state: 'none', unavailable: grd } })
    const c = await careConnectApi.case('1006358459')
    expect(c.documentsUnavailable).toEqual(docs)
    expect(c.guards.unavailable).toEqual(grd)
  })

  it('GET CareConnectSupport/Case/{documentNo}, escaped; guards default to never checked; money refusals kept', async () => {
    api.get.mockResolvedValue({
      documentNo: '1006358459',
      lines: [{ lineNumber: 1, outcome: 'unchanged', sentQuantity: 1, dispensedQuantity: 1 }],
      money: { available: false, unavailable: { code: 'INSURANCE_READ_FAILED', english: 'No', arabic: 'لا' } },
    })
    const c = await careConnectApi.case(' 1006/358 ')
    expect(api.get).toHaveBeenCalledWith('CareConnectSupport/Case/1006%2F358')
    expect(c.guards).toEqual({ state: 'none', checkedAt: null, failure: '', blocksInvoicing: false, findings: [], unavailable: null })
    expect(c.documentsUnavailable).toBeNull()
    expect(c.money.unavailable).toEqual({ code: 'INSURANCE_READ_FAILED', english: 'No', arabic: 'لا' })
    expect(c.money.priced).toBeNull()
    expect(c.lines[0].sentMaterialNumber).toBe('')
  })
})

describe('the aging setting', () => {
  it('a whole number of days from 1 to 30', () => {
    expect(agingProblem('')).toBe('missing')
    expect(agingProblem('three')).toBe('notNumber')
    expect(agingProblem('2.5')).toBe('notWhole')
    expect(agingProblem('0')).toBe('outOfRange')
    expect(agingProblem('31')).toBe('outOfRange')
    expect(agingProblem(' 1 ')).toBeNull()
    expect(agingProblem('30')).toBeNull()
  })

  it('PUT CareConnectSupport/Settings { agingDays }, answered like the GET', async () => {
    const answer = await careConnectApi.saveAgingDays(' 5 ', 3)
    expect(api.put).toHaveBeenCalledWith('CareConnectSupport/Settings', { agingDays: 5 })
    expect(answer.agingDays).toBe(5)
  })

  it('a value out of range, or the one saved, is never sent', async () => {
    await expect(careConnectApi.saveAgingDays('31', 3)).rejects.toBeInstanceOf(AgingNotSentError)
    await expect(careConnectApi.saveAgingDays('3', 3)).rejects.toBeInstanceOf(AgingNotSentError)
    expect(agingBody('3.0', 3)).toBeNull()
    expect(api.put).not.toHaveBeenCalled()
  })
})
