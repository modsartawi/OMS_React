/**
 * A Care Connect case's four sections (ticket 4569, BackOffice spec 4563), as the page draws them from 4568's case
 * answer. Pure: the words are the page's (`t()`); this module decides only what is shown, in which order, and what is
 * marked.
 *
 * - **Sent vs dispensed.** The server's line outcome (spec 3888's classification) is the authority: only `unchanged`
 *   reads as sent, so any other outcome — one the page does not know included — highlights its line.
 * - **Guard findings.** An empty list always says why it is empty: never checked, still waiting for the check, or
 *   checked with nothing fired.
 * - **Money.** Stored beside priced (spec 3389's insurance read); a figure that differs is marked. Nothing is recomputed
 *   here (the header conditions arrive with their money already read off the rate).
 */
import type {
  CareConnectCaseDocument,
  CareConnectCaseGuards,
  CareConnectCaseLine,
  CareConnectCaseMoney,
  CareConnectGuardDecision,
  CareConnectHeaderCondition,
  CareConnectMoneyFigures,
  CareConnectRefusal,
} from '@/core/models/care-connect-support'
import { CARE_CONNECT_DOCUMENT_KINDS } from '@/core/models/care-connect-support'
import type { Severity } from '@/core/ui/severity'
import { documentPagePath } from './paths'

/** The page's language: Arabic, or English for anything else. */
export type CaseLang = 'en' | 'ar'
export const caseLang = (language: string | undefined): CaseLang => (language?.startsWith('ar') ? 'ar' : 'en')

const inLang = (lang: CaseLang, en: string, ar: string) => (lang === 'ar' && ar.trim() ? ar : en)

/** A refusal's sentence in the page's language (English when its Arabic is blank). */
export const refusalText = (refusal: CareConnectRefusal, lang: CaseLang): string => inLang(lang, refusal.english, refusal.arabic)

// ── sent vs dispensed ─────────────────────────────────────────────────────────────────────

/** The outcome a line holds when it matches what Bupa sent. */
export const AS_SENT = 'unchanged'

/** The line outcomes the page has words for (BackOffice `BupaLineOutcomeKinds`, plus `unchanged`). */
export const LINE_OUTCOMES = [AS_SENT, 'resolved', 'autoResolved', 'swapped', 'quantityOnly', 'voided', 'unresolved'] as const

export interface DispensedItem {
  material: string
  name: string
  quantity: number
  uom: string
}

export interface LineRow {
  lineNumber: number
  sent: { material: string; sfdaCode: string; text: string; quantity: number; uom: string }
  /** Null when the line holds no item or is voided: nothing is dispensed. */
  dispensed: DispensedItem | null
  ourSfdaCode: string
  outcome: string
  unresolvedReason: string
  voided: boolean
  /** The line differs from what Bupa sent: the row is highlighted. */
  differs: boolean
  /** The dispensed item is another than the one sent (a swap). */
  itemDiffers: boolean
  /** The same item in another quantity. */
  quantityDiffers: boolean
}

export function lineRows(lines: readonly CareConnectCaseLine[], lang: CaseLang): LineRow[] {
  return [...lines]
    .sort((a, b) => a.lineNumber - b.lineNumber)
    .map((l) => {
      const dispenses = !l.voided && l.dispensedMaterialNumber.trim() !== ''
      return {
        lineNumber: l.lineNumber,
        sent: { material: l.sentMaterialNumber, sfdaCode: l.sentSfdaCode, text: l.sentText, quantity: l.sentQuantity, uom: l.sentUom },
        dispensed: dispenses
          ? {
              material: l.dispensedMaterialNumber,
              name: inLang(lang, l.dispensedNameEn, l.dispensedNameAr) || l.dispensedNameAr,
              quantity: l.dispensedQuantity,
              uom: l.dispensedUom,
            }
          : null,
        ourSfdaCode: l.ourSfdaCode,
        outcome: l.outcome || AS_SENT,
        unresolvedReason: l.unresolvedReason,
        voided: l.voided,
        differs: l.voided || (l.outcome || AS_SENT) !== AS_SENT,
        itemDiffers: l.outcome === 'swapped',
        quantityDiffers: l.outcome === 'quantityOnly',
      }
    })
}

/** A line outcome's badge tone. */
export function outcomeSev(outcome: string): Severity {
  switch (outcome) {
    case AS_SENT:
      return 'ok'
    case 'resolved':
    case 'autoResolved':
      return 'go'
    case 'swapped':
    case 'quantityOnly':
      return 'warn'
    case 'voided':
    case 'unresolved':
      return 'bad'
    default:
      return 'mute'
  }
}

// ── guard findings ────────────────────────────────────────────────────────────────────────

export interface FindingRow {
  lineNumber: number
  lineLive: boolean
  severity: string
  ruleId: string
  text: string
  tone: Severity
  exceptionId: string
  decision: CareConnectGuardDecision | null
  blocksInvoicing: boolean
}

/** Why a findings list is empty. */
export type EmptyFindings = 'notChecked' | 'pending' | 'noFindings'

export type GuardSection =
  /** The findings could not be read: unknown, never clear — and nothing is said about invoicing. */
  | { kind: 'unknown'; refusal: CareConnectRefusal; blocksInvoicing: false }
  | { kind: 'empty'; why: EmptyFindings; blocksInvoicing: boolean }
  | { kind: 'findings'; rows: FindingRow[]; blocksInvoicing: boolean }

/** A guard severity's tone: REFUSE is red, WARN amber, anything else informational. */
export function severitySev(severity: string): Severity {
  const s = severity.toUpperCase()
  return s === 'REFUSE' ? 'bad' : s === 'WARN' ? 'warn' : 'go'
}

const severityRank = (severity: string) => (severity.toUpperCase() === 'REFUSE' ? 0 : severity.toUpperCase() === 'WARN' ? 1 : 2)

/**
 * Why an empty findings list is empty. `none` is the server's default as well as "never checked", so it means not checked
 * only while no check time is stamped; with one, the check ran and nothing fired (spec 4563 code review).
 */
function emptyWhy(guards: CareConnectCaseGuards): EmptyFindings {
  if (guards.state === 'pending') return 'pending'
  if (guards.state === 'unchecked' || guards.state === '') return 'notChecked'
  if (guards.state === 'none') return guards.checkedAt ? 'noFindings' : 'notChecked'
  return 'noFindings'
}

export function guardSection(guards: CareConnectCaseGuards, lang: CaseLang): GuardSection {
  if (guards.unavailable) return { kind: 'unknown', refusal: guards.unavailable, blocksInvoicing: false }
  if (guards.findings.length === 0) return { kind: 'empty', why: emptyWhy(guards), blocksInvoicing: guards.blocksInvoicing }
  const rows = [...guards.findings]
    .sort(
      (a, b) =>
        Number(b.blocksInvoicing) - Number(a.blocksInvoicing) ||
        severityRank(a.severity) - severityRank(b.severity) ||
        a.lineNumber - b.lineNumber ||
        (a.ruleId < b.ruleId ? -1 : a.ruleId > b.ruleId ? 1 : 0),
    )
    .map((f) => ({
      lineNumber: f.lineNumber,
      lineLive: f.lineLive,
      severity: f.severity,
      ruleId: f.ruleId,
      text: inLang(lang, f.en, f.ar),
      tone: severitySev(f.severity),
      exceptionId: f.exceptionId,
      decision: f.decision,
      blocksInvoicing: f.blocksInvoicing,
    }))
  return { kind: 'findings', rows, blocksInvoicing: guards.blocksInvoicing || rows.some((r) => r.blocksInvoicing) }
}

// ── money ─────────────────────────────────────────────────────────────────────────────────

/** The five figures, in the order the section lists them. */
export const MONEY_FIGURES = ['gross', 'deductibleBase', 'deductible', 'patientShare', 'insurerShare'] as const
export type MoneyFigure = (typeof MONEY_FIGURES)[number]

export interface MoneyRow {
  key: MoneyFigure
  stored: number | null
  priced: number | null
  /** Both sides known: the figure was compared. A figure with a side unknown is marked "not compared". */
  compared: boolean
  /** Compared, and apart by more than half a fils. */
  differs: boolean
}

export type MoneySection =
  | { kind: 'unavailable'; refusal: CareConnectRefusal | null }
  | {
      kind: 'figures'
      rows: MoneyRow[]
      /** Priced by the engine, at least one figure compared, and every compared figure agrees with what is stored. */
      agrees: boolean
      engineRefusal: CareConnectRefusal | null
      moneySource: string
      headerConditions: CareConnectHeaderCondition[]
    }

const HALF_FILS = 0.0005
const apart = (a: number, b: number) => Math.abs(a - b) > HALF_FILS

export function moneySection(money: CareConnectCaseMoney): MoneySection {
  if (!money.available) return { kind: 'unavailable', refusal: money.unavailable }
  const priced: CareConnectMoneyFigures | null = money.priced
  const rows = MONEY_FIGURES.map((key) => {
    const stored = money.stored[key]
    const p = priced ? priced[key] : null
    const compared = stored !== null && p !== null
    return { key, stored, priced: p, compared, differs: stored !== null && p !== null && apart(stored, p) }
  })
  const comparedRows = rows.filter((r) => r.compared)
  return {
    kind: 'figures',
    rows,
    agrees: priced !== null && comparedRows.length > 0 && comparedRows.every((r) => !r.differs),
    engineRefusal: money.engineRefusal,
    moneySource: money.moneySource,
    headerConditions: money.headerConditions,
  }
}

// ── documents ─────────────────────────────────────────────────────────────────────────────

export type DocumentKind = (typeof CARE_CONNECT_DOCUMENT_KINDS)[number]

export interface DocumentRow {
  no: string
  kind: DocumentKind
  category: string
  parentNo: string | null
  typeDescription: string
  statusDescription: string
  storeCode: string
  entryTime: string
  tillInvoiceNo: string | null
  /** Its own web page, or null. */
  href: string | null
}

const kindOf = (kind: string): DocumentKind => ((CARE_CONNECT_DOCUMENT_KINDS as readonly string[]).includes(kind) ? (kind as DocumentKind) : 'OTHER')

export function documentRows(documents: readonly CareConnectCaseDocument[]): DocumentRow[] {
  return [...documents]
    .sort((a, b) => (a.entryTime < b.entryTime ? -1 : a.entryTime > b.entryTime ? 1 : 0))
    .map((d) => ({
      no: d.no,
      kind: kindOf(d.kind),
      category: d.category,
      parentNo: d.parentNo,
      typeDescription: d.documentTypeDescription || d.documentType || '',
      statusDescription: d.statusDescription || d.status || '',
      storeCode: d.storeCode ?? '',
      entryTime: d.entryTime,
      tillInvoiceNo: d.tillInvoiceNo,
      href: documentPagePath(d),
    }))
}
