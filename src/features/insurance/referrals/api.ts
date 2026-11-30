/**
 * The Tawuniya referral support doors (ticket 4567; BackOffice 4564–4566, `InsuranceReferralSupportWebEndpoints`).
 * Cookie-only; the list and a case behind `InsuranceReferralSupport.View`, the three acts behind `.Act`. The grant probe
 * (`InsuranceReferralSupport/Access`) is NOT called: the menu leaf, the page gates and the buttons read the one
 * permissions answer.
 *
 * Every call goes through `@/core/api` (`api-envelope`): the envelope, 401 and the error taxonomy are its — a refusal
 * (`COMPLETED_RETURN_IT`, `OPEN_ON_TILL`, …) throws an `ApiError` carrying the server's sentence. 🔑 No call sends an
 * actor: the server reads it off the session. Every answer is read field by field (`./wire`), and a body is only ever one
 * `./acts` made — a form with a problem is refused before any request.
 */
import { api } from '@/core/api'
import type { ReferralCase, ReferralGiveBackResult, ReferralListPage, ReferralListQuery, ReferralSettleResult } from '@/core/models/insurance-referral-support'
import { giveBackBody, resendBody, settleBody, type GiveBackForm, type ResendForm, type SettleForm } from './acts'
import { readCase, readGiveBackResult, readListPage, readSettleResult } from './wire'

const TAG = 'InsuranceReferralSupport'
const seg = (v: string) => encodeURIComponent(v.trim())

/** Every read sits under this prefix. */
export const REFERRALS_KEY = ['insurance-referrals'] as const
export const listKey = (query: ReferralListQuery) => [...REFERRALS_KEY, 'list', query] as const
export const caseKey = (episodeNumber: string) => [...REFERRALS_KEY, 'case', episodeNumber] as const

/** Thrown before any request when a dialog's form has a problem. */
export class ActNotSentError extends Error {
  constructor() {
    super('act not sent')
    this.name = 'ActNotSentError'
  }
}

export const referralsApi = {
  /** `GET InsuranceReferralSupport/List` — a page of hand-overs, with the count per reason. */
  async list(query: ReferralListQuery): Promise<ReferralListPage> {
    return readListPage(await api.get<unknown>(`${TAG}/List`, { ...query }))
  },

  /** `GET InsuranceReferralSupport/Case/{episodeNumber}` — reads Tawuniya and each selling store live. */
  async case(episodeNumber: string): Promise<ReferralCase> {
    return readCase(await api.get<unknown>(`${TAG}/Case/${seg(episodeNumber)}`))
  },

  /** `POST …/Invoices/{trxNumber}/GiveBack { reason, reference }` — the server reads the store again inside the act. */
  async giveBack(trxNumber: string, form: GiveBackForm): Promise<ReferralGiveBackResult> {
    const body = giveBackBody(form)
    if (!body) throw new ActNotSentError()
    return readGiveBackResult(await api.post<unknown>(`${TAG}/Invoices/${seg(trxNumber)}/GiveBack`, body))
  },

  /** `POST …/Attempts/{attemptId}/Settle { verdict, reason, reference }`. */
  async settle(form: SettleForm): Promise<ReferralSettleResult> {
    const body = settleBody(form)
    if (!body) throw new ActNotSentError()
    return readSettleResult(await api.post<unknown>(`${TAG}/Attempts/${seg(form.attemptId)}/Settle`, body))
  },

  /** `POST …/Invoices/{trxNumber}/ResendCancel { reason, reference }` — answered like a give-back. */
  async resendCancel(trxNumber: string, form: ResendForm): Promise<ReferralGiveBackResult> {
    const body = resendBody(form)
    if (!body) throw new ActNotSentError()
    return readGiveBackResult(await api.post<unknown>(`${TAG}/Invoices/${seg(trxNumber)}/ResendCancel`, body))
  },
}
