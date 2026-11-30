/**
 * Ticket 4567 (BackOffice spec 4563) — the Tawuniya doors at the `@/core/api` boundary, matched to 4564–4566 as built:
 * the paths, the query, the act bodies (never an actor), what is refused before any call, and what of each answer is kept
 * (a store read's numeric enum read as its name).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn(), post: vi.fn() }))
vi.mock('@/core/api', async (actual) => ({ ...(await actual<typeof import('@/core/api')>()), api }))

const { referralsApi, ActNotSentError } = await import('./api')

beforeEach(() => {
  api.get.mockReset()
  api.post.mockReset()
})

describe('the reads', () => {
  it('GET InsuranceReferralSupport/List with 4565’s query names; extras dropped, a missing field read empty', async () => {
    api.get.mockResolvedValue({
      from: '2026-11-01T00:00:00',
      to: '2026-11-30T00:00:00',
      page: 1,
      pageSize: 50,
      total: 1,
      counts: { all: 7, needsAttention: 1, unanswered: 1 },
      rows: [{ episodeNumber: 'REF-292', memberId: 'TW-1', storeCode: 'P077', trxNumber: 'T1', hqInvoiceState: 'NOT_AT_HQ', status: 'PENDING', ageMinutes: 125, reasons: ['UNANSWERED'], patientName: 'never kept' }],
    })
    const page = await referralsApi.list({ view: 'attention', reason: 'UNANSWERED', search: '', page: 1, pageSize: 50 })
    expect(api.get).toHaveBeenCalledWith('InsuranceReferralSupport/List', { view: 'attention', reason: 'UNANSWERED', search: '', page: 1, pageSize: 50 })
    expect(page.counts).toEqual({ all: 7, needsAttention: 1, unanswered: 1, heldOnUnfinished: 0, unjudged: 0, cancelFailed: 0 })
    expect(page.rows[0]).toEqual({
      episodeNumber: 'REF-292',
      memberId: 'TW-1',
      storeCode: 'P077',
      trxNumber: 'T1',
      hqInvoiceState: 'NOT_AT_HQ',
      status: 'PENDING',
      handedOverAt: '',
      lastActivityAt: '',
      ageMinutes: 125,
      reasons: ['UNANSWERED'],
      medications: [],
    })
  })

  it('GET …/Case/{episodeNumber}, escaped; a store read’s numeric state is read as its name', async () => {
    api.get.mockResolvedValue({
      episodeNumber: 'REF 9',
      invoices: [
        { trxNumber: 'T1', storeRead: { storeCode: 'P077', trxNumber: 'T1', state: 2, source: 'NewPos', storeStatus: 'VOIDED' }, storeState: 'NeverCompleted', allowedAction: 'GiveBack' },
        { trxNumber: 'T2', storeRead: { state: 3 }, allowedAction: 'StoreUnreachable' },
        { trxNumber: 'T3', storeRead: null, allowedAction: 'Nothing' },
      ],
    })
    const c = await referralsApi.case(' REF 9 ')
    expect(api.get).toHaveBeenCalledWith('InsuranceReferralSupport/Case/REF%209')
    expect(c.invoices.map((i) => [i.trxNumber, i.storeRead?.state ?? null, i.storeState, i.allowedAction])).toEqual([
      ['T1', 'NeverCompleted', 'NeverCompleted', 'GiveBack'],
      ['T2', 'Unreachable', 'Unreachable', 'StoreUnreachable'],
      ['T3', null, '', 'Nothing'],
    ])
    expect(c.episode).toEqual({ isRead: false, readError: '', status: '', providerName: '', medications: [], rejected: [] })
  })
})

describe('the acts', () => {
  it('Give back posts { reason, reference } to …/Invoices/{trx}/GiveBack — no actor', async () => {
    api.post.mockResolvedValue({ trxNumber: 'T1', outcome: 'GIVEN_BACK', message: 'm', storeReads: [{ state: 2 }], givenBack: [{ serviceId: '1', quantity: 60, reason: '' }] })
    const r = await referralsApi.giveBack('T 1', { reason: 'TILL_HUNG', reference: ' INC-1 ' })
    expect(api.post).toHaveBeenCalledWith('InsuranceReferralSupport/Invoices/T%201/GiveBack', { reason: 'TILL_HUNG', reference: 'INC-1' })
    expect(r.outcome).toBe('GIVEN_BACK')
    expect(r.storeReads[0].state).toBe('NeverCompleted')
    expect(r.givenBack[0]).toEqual({ episodeNumber: '', serviceId: '1', itemNumber: '', quantity: 60, reason: '' })
    expect(r.unresolved).toEqual([])
  })

  it('Settle posts { verdict, reason, reference } to …/Attempts/{id}/Settle, and keeps the give-back that followed', async () => {
    api.post.mockResolvedValue({ attemptId: 'A1', outcome: 'GIVEN_BACK', giveBack: { outcome: 'GIVEN_BACK', givenBack: [] } })
    const r = await referralsApi.settle({ attemptId: 'A1', verdict: 'TOOK', reference: 'Desk, Sara' })
    expect(api.post).toHaveBeenCalledWith('InsuranceReferralSupport/Attempts/A1/Settle', { verdict: 'TOOK', reason: 'TAWUNIYA_CONFIRMED_TOOK', reference: 'Desk, Sara' })
    expect(r.giveBack?.outcome).toBe('GIVEN_BACK')
  })

  it('Re-send posts { reason: RESEND, reference } to …/Invoices/{trx}/ResendCancel', async () => {
    api.post.mockResolvedValue({ outcome: 'RESENT' })
    await referralsApi.resendCancel('T1', { reference: '' })
    expect(api.post).toHaveBeenCalledWith('InsuranceReferralSupport/Invoices/T1/ResendCancel', { reason: 'RESEND', reference: '' })
  })

  it('a form with a problem is refused before any request', async () => {
    await expect(referralsApi.giveBack('T1', { reason: '', reference: '' })).rejects.toBeInstanceOf(ActNotSentError)
    await expect(referralsApi.settle({ attemptId: 'A1', verdict: 'TOOK', reference: '' })).rejects.toBeInstanceOf(ActNotSentError)
    await expect(referralsApi.resendCancel('T1', { reference: 'x'.repeat(401) })).rejects.toBeInstanceOf(ActNotSentError)
    expect(api.post).not.toHaveBeenCalled()
  })
})
