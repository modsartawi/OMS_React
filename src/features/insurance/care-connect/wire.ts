/**
 * The Care Connect doors' answers, read field by field (ticket 4569, BackOffice 4568's shapes in
 * `@/core/models/care-connect-support`). Nothing the server sends beyond the agreed fields is kept, and a field it left
 * out reads as its empty value — never `undefined` on screen, never a throw.
 */
import type {
  CareConnectCase,
  CareConnectCaseDocument,
  CareConnectCaseGuards,
  CareConnectCaseLine,
  CareConnectCaseMoney,
  CareConnectCounts,
  CareConnectGuardDecision,
  CareConnectGuardFinding,
  CareConnectHeaderCondition,
  CareConnectLineMoney,
  CareConnectListPage,
  CareConnectListRow,
  CareConnectMoneyFigures,
  CareConnectRefusal,
  CareConnectSettingChange,
  CareConnectSettings,
} from '@/core/models/care-connect-support'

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

function readCounts(v: unknown): CareConnectCounts {
  const o = obj(v)
  return {
    needsAttention: num(o.needsAttention),
    refuseGuard: num(o.refuseGuard),
    lineDiffers: num(o.lineDiffers),
    returnInProgress: num(o.returnInProgress),
    notInvoiced: num(o.notInvoiced),
    all: num(o.all),
  }
}

function readListRow(v: unknown): CareConnectListRow {
  const o = obj(v)
  return {
    documentNo: str(o.documentNo),
    erxOrderNo: str(o.erxOrderNo),
    memberId: str(o.memberId),
    mobile: str(o.mobile),
    storeCode: str(o.storeCode),
    placedAt: str(o.placedAt),
    status: str(o.status),
    lines: num(o.lines),
    invoiceNo: str(o.invoiceNo),
    reasons: strings(o.reasons),
  }
}

export function readListPage(v: unknown): CareConnectListPage {
  const o = obj(v)
  return {
    from: str(o.from),
    to: str(o.to),
    page: num(o.page) || 1,
    pageSize: num(o.pageSize),
    total: num(o.total),
    agingDays: num(o.agingDays),
    counts: readCounts(o.counts),
    rows: list(o.rows, readListRow),
  }
}

function readLine(v: unknown): CareConnectCaseLine {
  const o = obj(v)
  return {
    lineNumber: num(o.lineNumber),
    voided: bool(o.voided),
    outcome: str(o.outcome),
    unresolvedReason: str(o.unresolvedReason),
    sentMaterialNumber: str(o.sentMaterialNumber),
    sentSfdaCode: str(o.sentSfdaCode),
    sentText: str(o.sentText),
    sentQuantity: num(o.sentQuantity),
    sentUom: str(o.sentUom),
    dispensedMaterialNumber: str(o.dispensedMaterialNumber),
    dispensedNameEn: str(o.dispensedNameEn),
    dispensedNameAr: str(o.dispensedNameAr),
    dispensedQuantity: num(o.dispensedQuantity),
    dispensedUom: str(o.dispensedUom),
    ourSfdaCode: str(o.ourSfdaCode),
  }
}

function readRefusal(v: unknown): CareConnectRefusal | null {
  if (!isObj(v)) return null
  const o = obj(v)
  return { code: str(o.code), english: str(o.english), arabic: str(o.arabic) }
}

function readFigures(v: unknown): CareConnectMoneyFigures {
  const o = obj(v)
  return {
    gross: numOrNull(o.gross),
    deductibleBase: numOrNull(o.deductibleBase),
    deductible: numOrNull(o.deductible),
    patientShare: numOrNull(o.patientShare),
    insurerShare: numOrNull(o.insurerShare),
  }
}

const readFiguresOrNull = (v: unknown): CareConnectMoneyFigures | null => (isObj(v) ? readFigures(v) : null)

function readHeaderCondition(v: unknown): CareConnectHeaderCondition {
  const o = obj(v)
  return {
    conditionType: str(o.conditionType),
    description: str(o.description),
    conditionRate: num(o.conditionRate),
    money: num(o.money),
    isStatistical: bool(o.isStatistical),
  }
}

function readLineMoney(v: unknown): CareConnectLineMoney {
  const o = obj(v)
  return { lineNumber: num(o.lineNumber), engineState: str(o.engineState), stored: readFigures(o.stored), priced: readFiguresOrNull(o.priced) }
}

function readMoney(v: unknown): CareConnectCaseMoney {
  const o = obj(v)
  return {
    available: bool(o.available),
    unavailable: readRefusal(o.unavailable),
    moneySource: str(o.moneySource),
    stored: readFigures(o.stored),
    priced: readFiguresOrNull(o.priced),
    engineRefusal: readRefusal(o.engineRefusal),
    headerConditions: list(o.headerConditions, readHeaderCondition),
    lines: list(o.lines, readLineMoney),
  }
}

function readDocument(v: unknown): CareConnectCaseDocument {
  const o = obj(v)
  return {
    no: str(o.no),
    category: str(o.category),
    kind: str(o.kind),
    parentNo: strOrNull(o.parentNo),
    documentType: strOrNull(o.documentType),
    documentTypeDescription: strOrNull(o.documentTypeDescription),
    status: strOrNull(o.status),
    statusDescription: strOrNull(o.statusDescription),
    storeCode: strOrNull(o.storeCode),
    entryTime: str(o.entryTime),
    pageKind: strOrNull(o.pageKind),
    tillInvoiceNo: strOrNull(o.tillInvoiceNo),
  }
}

function readDecision(v: unknown): CareConnectGuardDecision | null {
  if (!isObj(v)) return null
  const o = obj(v)
  return {
    outcome: str(o.outcome),
    outcomeCode: str(o.outcomeCode),
    reasonCode: str(o.reasonCode),
    note: str(o.note),
    user: str(o.user),
    answeredAt: str(o.answeredAt),
  }
}

function readFinding(v: unknown): CareConnectGuardFinding {
  const o = obj(v)
  return {
    lineNumber: num(o.lineNumber),
    lineLive: bool(o.lineLive),
    severity: str(o.severity),
    ruleId: str(o.ruleId),
    heading: str(o.heading),
    en: str(o.en),
    ar: str(o.ar),
    exceptionId: str(o.exceptionId),
    decision: readDecision(o.decision),
    blocksInvoicing: bool(o.blocksInvoicing),
  }
}

function readGuards(v: unknown): CareConnectCaseGuards {
  const o = obj(v)
  return {
    state: str(o.state) || 'none',
    checkedAt: strOrNull(o.checkedAt),
    failure: str(o.failure),
    blocksInvoicing: bool(o.blocksInvoicing),
    findings: list(o.findings, readFinding),
    unavailable: readRefusal(o.unavailable),
  }
}

export function readCase(v: unknown): CareConnectCase {
  const o = obj(v)
  return {
    documentNo: str(o.documentNo),
    erxOrderNo: str(o.erxOrderNo),
    bupaReference: str(o.bupaReference),
    approvalNo: str(o.approvalNo),
    memberId: str(o.memberId),
    mobile: str(o.mobile),
    storeCode: str(o.storeCode),
    placedAt: str(o.placedAt),
    status: str(o.status),
    reasons: strings(o.reasons),
    agingDays: num(o.agingDays),
    lines: list(o.lines, readLine),
    money: readMoney(o.money),
    documents: list(o.documents, readDocument),
    documentsUnavailable: readRefusal(o.documentsUnavailable),
    guards: readGuards(o.guards),
  }
}

function readChange(v: unknown): CareConnectSettingChange {
  const o = obj(v)
  return { key: str(o.key), oldValue: num(o.oldValue), newValue: num(o.newValue), changedBy: str(o.changedBy), changedAt: str(o.changedAt) }
}

export function readSettings(v: unknown): CareConnectSettings {
  const o = obj(v)
  return {
    agingDays: num(o.agingDays),
    defaultAgingDays: num(o.defaultAgingDays),
    min: num(o.min),
    max: num(o.max),
    updatedBy: str(o.updatedBy),
    updatedAt: strOrNull(o.updatedAt),
    changes: list(o.changes, readChange),
  }
}
