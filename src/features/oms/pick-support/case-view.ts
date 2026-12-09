// The Search tab's case strip — Diagnosis, Serial, Attempts, Holds (spec 5019, BackOffice 5025; oms 1071): its URL
// state, the documents and serials the case names, and the readings of the three history doors. Pure: no React, no `t`.

import type {
  PickSupportDiagnosis,
  PickSupportHoldUnit,
  PickSupportResolution,
  PickSupportSerialLife,
} from '@/core/models/pick-support'

export const CASE_TABS = ['diagnosis', 'serial', 'attempts', 'holds'] as const
export type CaseTab = (typeof CASE_TABS)[number]

/**
 * `?case=` (Diagnosis is the default and writes nothing), `?doc=` (the picking document Attempts and Holds read) and
 * `?gtin=` / `?serial=` (the unit Serial reads). Each subject is kept when the tab changes, so going back reads it again.
 */
export interface CaseQuery {
  case: CaseTab
  doc: string
  gtin: string
  serial: string
}

export function caseFromParams(params: URLSearchParams): CaseQuery {
  const read = (k: string) => (params.get(k) ?? '').trim()
  const tab = read('case') as CaseTab
  return { case: CASE_TABS.includes(tab) ? tab : 'diagnosis', doc: read('doc'), gtin: read('gtin'), serial: read('serial') }
}

export function caseToParams(q: CaseQuery): URLSearchParams {
  const out = new URLSearchParams()
  if (q.case !== 'diagnosis') out.set('case', q.case)
  for (const k of ['doc', 'gtin', 'serial'] as const) if (q[k].trim()) out.set(k, q[k].trim())
  return out
}

const distinct = (values: string[]) => [...new Set(values.map((v) => v.trim()).filter(Boolean))]

/**
 * The picking documents the case names, each once, in the order shown: the opened diagnosis's documents, then the
 * serial holds', then the approval picks'. Offered as one-click subjects for Attempts and Holds.
 */
export function caseDocuments(resolution: PickSupportResolution | undefined, diagnosis: PickSupportDiagnosis | undefined): string[] {
  return distinct([
    ...(diagnosis?.documents ?? []).map((d) => d.documentNo ?? ''),
    ...(resolution?.serials ?? []).map((h) => h.documentNo ?? ''),
    ...(resolution?.approvalDocuments ?? []).map((a) => a.documentNo ?? ''),
  ])
}

export interface CaseSerial {
  gtin: string
  serial: string
}

/**
 * The GTIN + serial pairs the case shows, each once: the diagnosis's units, the serial holds, the approval picks'
 * units. A withheld serial is never offered (the server blanked it), nor a unit without one.
 */
export function caseSerials(resolution: PickSupportResolution | undefined, diagnosis: PickSupportDiagnosis | undefined): CaseSerial[] {
  const all: { gtin: string; serialNumber: string; serialWithheld?: boolean }[] = [
    ...(diagnosis?.documents ?? []).flatMap((d) => (d.lines ?? []).flatMap((l) => l.units ?? [])),
    ...(resolution?.serials ?? []),
    ...(resolution?.approvalDocuments ?? []).flatMap((a) => a.units ?? []),
  ]
  const seen = new Set<string>()
  const out: CaseSerial[] = []
  for (const u of all) {
    const gtin = (u.gtin ?? '').trim()
    const serial = (u.serialNumber ?? '').trim()
    if (u.serialWithheld === true || !gtin || !serial) continue
    const k = `${gtin}|${serial}`
    if (seen.has(k)) continue
    seen.add(k)
    out.push({ gtin, serial })
  }
  return out
}

/**
 * - `withheld` — the caller lacks the serial grant: the server looked nothing up, so nothing is drawn;
 * - `noMatch` — nothing names the serial: the server's sentence;
 * - `life` — the answer, with `gone` when the HQ ledger's net is one pack or more (the figure the sold checks read).
 */
export type SerialLifeView =
  | { kind: 'withheld' }
  | { kind: 'noMatch'; messageEn: string; messageAr: string }
  | ({ kind: 'life'; gone: boolean } & PickSupportSerialLife)

export function serialLifeView(life: PickSupportSerialLife): SerialLifeView {
  if (life.serialWithheld) return { kind: 'withheld' }
  if (!life.matched) return { kind: 'noMatch', messageEn: life.messageEn ?? '', messageAr: life.messageAr ?? '' }
  return { ...life, kind: 'life', gone: life.netBalance >= 1 }
}

/**
 * A hold-ledger unit: `stale` when the ledger still holds it but it is no longer on the document (a hold nothing will
 * release), `held` while held on the document, `free` when nothing is held.
 */
export type HoldUnitFlag = 'stale' | 'held' | 'free'

export function holdUnitFlag(u: Pick<PickSupportHoldUnit, 'held' | 'onDocument'>): HoldUnitFlag {
  if (u.held <= 0) return 'free'
  return u.onDocument ? 'held' : 'stale'
}
