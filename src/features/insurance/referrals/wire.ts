/**
 * The Tawuniya referral doors' answers, read field by field (ticket 4567, BackOffice 4564–4566's shapes in
 * `@/core/models/insurance-referral-support`). Nothing the server sends beyond the agreed fields is kept, and a field it
 * left out reads as its empty value — never `undefined` on screen, never a throw.
 *
 * ⚠️ SIS.Api serialises enums as numbers (no `JsonStringEnumConverter`): a store read's `state` arrives as `0`–`4`, read
 * here into its name (`ReferralInvoiceStoreState` order). The case's own `storeState` already carries the name.
 */
import {
  REFERRAL_STORE_STATES,
  type ReferralCase,
  type ReferralCaseInvoice,
  type ReferralCounts,
  type ReferralDispensedBy,
  type ReferralGiveBackLine,
  type ReferralGiveBackResult,
  type ReferralListPage,
  type ReferralListRow,
  type ReferralLiveEpisode,
  type ReferralLiveMedication,
  type ReferralLiveRejected,
  type ReferralMedication,
  type ReferralPendingAttempt,
  type ReferralSettleResult,
  type ReferralStoreRead,
  type ReferralTimelineRow,
} from '@/core/models/insurance-referral-support'

type Obj = Record<string, unknown>
const obj = (v: unknown): Obj => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Obj) : {})
const isObj = (v: unknown) => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown): string => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '')
const strOrNull = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null)
const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
const numOrNull = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const bool = (v: unknown): boolean => v === true
const list = <T>(v: unknown, read: (x: unknown) => T): T[] => (Array.isArray(v) ? v.map(read) : [])
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])

/** A store state by name, whether the server sent the enum's name or its number. An unknown one stays as sent. */
export function storeStateName(v: unknown): string {
  if (typeof v === 'number') return REFERRAL_STORE_STATES[v] ?? String(v)
  return str(v)
}

function readCounts(v: unknown): ReferralCounts {
  const o = obj(v)
  return {
    all: num(o.all),
    needsAttention: num(o.needsAttention),
    unanswered: num(o.unanswered),
    heldOnUnfinished: num(o.heldOnUnfinished),
    unjudged: num(o.unjudged),
    cancelFailed: num(o.cancelFailed),
  }
}

function readMedication(v: unknown): ReferralMedication {
  const o = obj(v)
  return {
    serviceId: str(o.serviceId),
    itemNumber: str(o.itemNumber),
    dispensed: num(o.dispensed),
    pending: num(o.pending),
    cancelled: num(o.cancelled),
    outstanding: num(o.outstanding),
  }
}

function readListRow(v: unknown): ReferralListRow {
  const o = obj(v)
  return {
    episodeNumber: str(o.episodeNumber),
    memberId: str(o.memberId),
    storeCode: str(o.storeCode),
    trxNumber: str(o.trxNumber),
    hqInvoiceState: str(o.hqInvoiceState),
    status: str(o.status),
    handedOverAt: str(o.handedOverAt),
    lastActivityAt: str(o.lastActivityAt),
    ageMinutes: num(o.ageMinutes),
    reasons: strings(o.reasons),
    medications: list(o.medications, readMedication),
  }
}

export function readListPage(v: unknown): ReferralListPage {
  const o = obj(v)
  return {
    from: str(o.from),
    to: str(o.to),
    page: num(o.page) || 1,
    pageSize: num(o.pageSize),
    total: num(o.total),
    counts: readCounts(o.counts),
    rows: list(o.rows, readListRow),
  }
}

function readDispensedBy(v: unknown): ReferralDispensedBy {
  const o = obj(v)
  return { dispensedBy: str(o.dispensedBy), providerId: str(o.providerId), quantity: num(o.quantity), isUs: bool(o.isUs) }
}

function readLiveMedication(v: unknown): ReferralLiveMedication {
  const o = obj(v)
  return {
    serviceId: str(o.serviceId),
    sbsCode: str(o.sbsCode),
    description: str(o.description),
    status: str(o.status),
    requested: num(o.requested),
    approved: num(o.approved),
    remaining: num(o.remaining),
    dispensedByUs: num(o.dispensedByUs),
    dispensedElsewhere: num(o.dispensedElsewhere),
    ourRecordsOutstanding: num(o.ourRecordsOutstanding),
    breakdown: list(o.breakdown, readDispensedBy),
  }
}

function readRejected(v: unknown): ReferralLiveRejected {
  const o = obj(v)
  return { serviceId: str(o.serviceId), description: str(o.description), requested: num(o.requested), rejectionReason: str(o.rejectionReason) }
}

function readEpisode(v: unknown): ReferralLiveEpisode {
  const o = obj(v)
  return {
    isRead: bool(o.isRead),
    readError: str(o.readError),
    status: str(o.status),
    providerName: str(o.providerName),
    medications: list(o.medications, readLiveMedication),
    rejected: list(o.rejected, readRejected),
  }
}

function readTimelineRow(v: unknown): ReferralTimelineRow {
  const o = obj(v)
  return {
    at: str(o.at),
    completedAt: strOrNull(o.completedAt),
    dispenseId: str(o.dispenseId),
    attemptId: str(o.attemptId),
    action: str(o.action),
    status: str(o.status),
    serviceId: str(o.serviceId),
    itemNumber: str(o.itemNumber),
    quantity: num(o.quantity),
    storeCode: str(o.storeCode),
    staffId: str(o.staffId),
    failureReason: str(o.failureReason),
    guardCheckId: str(o.guardCheckId),
    guardDecisionId: str(o.guardDecisionId),
    isGuardUnchecked: bool(o.isGuardUnchecked),
    eligibilityId: str(o.eligibilityId),
    trxNumber: str(o.trxNumber),
    refundTrxNumber: str(o.refundTrxNumber),
    isSupportAct: bool(o.isSupportAct),
    actedBy: str(o.actedBy),
    actReason: str(o.actReason),
    actReference: str(o.actReference),
  }
}

export function readStoreRead(v: unknown): ReferralStoreRead {
  const o = obj(v)
  return {
    storeCode: str(o.storeCode),
    trxNumber: str(o.trxNumber),
    state: storeStateName(o.state),
    source: str(o.source),
    storeStatus: str(o.storeStatus),
  }
}

function readPendingAttempt(v: unknown): ReferralPendingAttempt {
  const o = obj(v)
  return { attemptId: str(o.attemptId), action: str(o.action), at: str(o.at), callOver: bool(o.callOver), unjudged: bool(o.unjudged), quantity: num(o.quantity) }
}

function readInvoice(v: unknown): ReferralCaseInvoice {
  const o = obj(v)
  const storeRead = isObj(o.storeRead) ? readStoreRead(o.storeRead) : null
  return {
    trxNumber: str(o.trxNumber),
    storeCode: str(o.storeCode),
    status: str(o.status),
    hqInvoiceState: str(o.hqInvoiceState),
    amount: numOrNull(o.amount),
    patientShare: numOrNull(o.patientShare),
    creditNotes: strings(o.creditNotes),
    medications: list(o.medications, readMedication),
    storeRead,
    storeState: str(o.storeState) || (storeRead?.state ?? ''),
    pendingAttempts: list(o.pendingAttempts, readPendingAttempt),
    allowedAction: str(o.allowedAction),
    allowedActionMessage: str(o.allowedActionMessage),
  }
}

export function readCase(v: unknown): ReferralCase {
  const o = obj(v)
  return {
    episodeNumber: str(o.episodeNumber),
    memberId: str(o.memberId),
    policyNumber: str(o.policyNumber),
    eligibilityIds: strings(o.eligibilityIds),
    storeCodes: strings(o.storeCodes),
    status: str(o.status),
    episode: readEpisode(o.episode),
    timeline: list(o.timeline, readTimelineRow),
    invoices: list(o.invoices, readInvoice),
  }
}

function readLine(v: unknown): ReferralGiveBackLine {
  const o = obj(v)
  return { episodeNumber: str(o.episodeNumber), serviceId: str(o.serviceId), itemNumber: str(o.itemNumber), quantity: num(o.quantity), reason: str(o.reason) }
}

export function readGiveBackResult(v: unknown): ReferralGiveBackResult {
  const o = obj(v)
  return {
    trxNumber: str(o.trxNumber),
    outcome: str(o.outcome),
    message: str(o.message),
    storeReads: list(o.storeReads, readStoreRead),
    givenBack: list(o.givenBack, readLine),
    neverReached: list(o.neverReached, readLine),
    unresolved: list(o.unresolved, readLine),
  }
}

export function readSettleResult(v: unknown): ReferralSettleResult {
  const o = obj(v)
  return {
    attemptId: str(o.attemptId),
    trxNumber: str(o.trxNumber),
    verdict: str(o.verdict),
    outcome: str(o.outcome),
    message: str(o.message),
    storeReads: list(o.storeReads, readStoreRead),
    giveBack: isObj(o.giveBack) ? readGiveBackResult(o.giveBack) : null,
  }
}
