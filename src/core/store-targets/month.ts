/**
 * The target owner's month rules (BackOffice spec 4974, tickets 4975-4977; web 1063): a refused file's problems by row, what
 * the publish offers, a correction's block, amounts at their currency's decimals, the compare's rows. Pure: no React, no `t`
 * — the pages word the `key`s in the `store-target-months` namespace.
 */
import { apiErrorData } from '@/core/api'
import { currencyDecimals } from '@/core/money'
import {
  ST_CORRECTION_NOTE_MAX,
  ST_CURRENCY_COLUMN,
  type StChecks,
  type StCompare,
  type StCompareLine,
  type StCorrectionBody,
  type StMonthAccess,
  type StProblem,
  type StValues,
  type StWarning,
} from '@/core/models/store-target-months'

/**
 * The problems a refusal carries in its `data` (`{ code, problems: [{ code, row, column, message }] }`, BackOffice
 * `StoreTargetRefusal.FailureData`), by row then column — the file's own (row 0, the header row's headings) first. A
 * refusal without them, or anything malformed, lists none: the page shows the server's message alone.
 */
export function refusalProblems(err: unknown): StProblem[] {
  const data = apiErrorData(err) as { problems?: unknown } | null
  if (!data || !Array.isArray(data.problems)) return []
  return data.problems
    .filter((p): p is StProblem => !!p && typeof p === 'object' && typeof (p as StProblem).row === 'number')
    .map((p) => ({ code: String(p.code ?? ''), row: p.row, column: String(p.column ?? ''), message: String(p.message ?? '') }))
    .sort((a, b) => a.row - b.row || a.column.localeCompare(b.column))
}

/** What the publish offers the reader, before anything is sent (the server checks the same again). */
export type PublishOffer =
  | { kind: 'readOnly' }
  | { kind: 'compareOnly' }
  | { kind: 'noDraft' }
  | { kind: 'checking' }
  | { kind: 'held'; unaccepted: StWarning[] }
  | { kind: 'ready'; stores: number; inserted: number; updated: number; untouched: number }

/**
 * The publish, as the page offers it: none for a reader without the owner's grant; "compare only" while the server's
 * `StoreTargets:Publish` switch is off (`canPublish` false); held, naming every unaccepted warning, while one is; else ready,
 * with how many stores it writes (new and replaced) and how many of the table's stores it leaves as they are.
 */
export function publishOffer({
  access,
  hasDraft,
  checks,
  compare,
}: {
  access: StMonthAccess
  /** Undefined while the draft is still being read. */
  hasDraft: boolean | undefined
  checks: StChecks | undefined
  compare: StCompare | undefined
}): PublishOffer {
  if (!access.canMaintain) return { kind: 'readOnly' }
  if (!access.canPublish) return { kind: 'compareOnly' }
  if (hasDraft === undefined) return { kind: 'checking' }
  if (!hasDraft) return { kind: 'noDraft' }
  if (!checks || !compare) return { kind: 'checking' }
  const unaccepted = checks.warnings.filter((w) => !w.accepted)
  if (unaccepted.length > 0) return { kind: 'held', unaccepted }
  const written = compare.stores.filter((s) => s.inDraft)
  return {
    kind: 'ready',
    stores: written.length,
    inserted: written.filter((s) => !s.inTable).length,
    updated: written.filter((s) => s.inTable).length,
    untouched: compare.stores.filter((s) => s.untouched).length,
  }
}

/** A figure with more precision than `decimals` (the server holds three): drawn at three, so it is never hidden. */
const finerThan = (value: number, decimals: number) => Math.abs(Math.round(value * 1000) - Math.round(value * 10 ** decimals) * 10 ** (3 - decimals)) > 0

/**
 * A figure at its currency's decimals (`@/core/money`: three for BHD, two otherwise), grouped in Latin digits. A figure
 * finer than its currency draws keeps its third decimal; no currency known = two, the same way. '' for no figure.
 */
export function amountText(value: number | null | undefined, currency: string | null | undefined, decimals = currencyDecimals(currency)): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return ''
  const places = finerThan(value, decimals) ? 3 : decimals
  return value.toLocaleString('en-US', { minimumFractionDigits: places, maximumFractionDigits: places })
}

/** A difference, signed (`+1.50`, `-0.125`; zero bare). */
export function changeText(value: number | null | undefined, currency: string | null | undefined, decimals = currencyDecimals(currency)): string {
  const text = amountText(value, currency, decimals)
  return typeof value === 'number' && value > 0 ? `+${text}` : text
}

/** The decimals of a figure summed over several currencies: the finest of them (two when none is known). */
export const decimalsFor = (currencies: readonly string[]): number => Math.max(2, ...currencies.map((c) => currencyDecimals(c)))

/** Each store's currency, off its draft row / version (`DocumentCurrency`); '' when the row has none. */
export function currencyOfRows(rows: readonly { storeCode: string; values: StValues }[]): Record<string, string> {
  const out: Record<string, string> = {}
  for (const r of rows) {
    const c = r.values[ST_CURRENCY_COLUMN]
    out[r.storeCode] = typeof c === 'string' ? c.trim().toUpperCase() : ''
  }
  return out
}

/**
 * The compare's stores in code order. Only-different keeps the stores the draft changes (a figure differs from the table, or
 * the table has no row) and the table's stores the draft leaves out; a typed store narrows to the codes holding it.
 */
export function compareRows(view: StCompare, { onlyDifferent, store }: { onlyDifferent: boolean; store: string }): StCompareLine[] {
  const typed = store.trim().toUpperCase()
  return view.stores
    .filter((l) => !onlyDifferent || l.differs || l.untouched)
    .filter((l) => !typed || l.storeCode.toUpperCase().includes(typed))
    .sort((a, b) => a.storeCode.localeCompare(b.storeCode))
}

/** Arabic-Indic (U+0660..) and Eastern Arabic (U+06F0..) digits and the Arabic decimal point (U+066B) as ASCII. */
const asciiDigits = (text: string): string =>
  text.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0)).replace(/٫/g, '.')

/**
 * A typed figure: a plain number with up to three decimals (no thousands separator, no comma decimal), or null. Arabic digits
 * and the Arabic decimal point, as an Arabic keyboard types them, read as the same number.
 */
export function parseFigure(text: string): number | null {
  const t = asciiDigits(text.trim())
  return /^-?\d{1,15}(\.\d{1,3})?$/.test(t) ? Number(t) : null
}

/** The correction form: the new figures as typed (by column; '' = unchanged), the reason code, the note. */
export interface CorrectionForm {
  store: string
  figures: Record<string, string>
  reason: string
  note: string
  requestId: string
  acceptWarnings: boolean
}

export const emptyCorrection = (store: string, requestId = ''): CorrectionForm => ({ store, figures: {}, reason: '', note: '', requestId, acceptWarnings: false })

export const CORRECTION_BLOCKS = ['store', 'reason', 'figure', 'noChange', 'noteTooLong', 'note'] as const
export type CorrectionBlock = (typeof CORRECTION_BLOCKS)[number]

/** The figures typed that differ from the store's current row (a blank one is left as it is). */
function changedFigures(form: CorrectionForm, before: StValues): Record<string, number> | 'figure' {
  const out: Record<string, number> = {}
  for (const [column, text] of Object.entries(form.figures)) {
    if (text.trim() === '') continue
    const value = parseFigure(text)
    if (value === null) return 'figure'
    if (value !== before[column]) out[column] = value
  }
  return out
}

/**
 * What holds the correction, the first thing missing: the store, the reason (never saved without one), a figure that is
 * not a number of up to three decimals, no figure changed, a note past its width, warnings accepted without a note.
 */
export function correctionBlock(form: CorrectionForm, before: StValues): CorrectionBlock | null {
  if (!form.store.trim()) return 'store'
  if (!form.reason.trim()) return 'reason'
  const changed = changedFigures(form, before)
  if (changed === 'figure') return 'figure'
  if (Object.keys(changed).length === 0) return 'noChange'
  const note = form.note.trim()
  if (note.length > ST_CORRECTION_NOTE_MAX) return 'noteTooLong'
  if (form.acceptWarnings && note.length === 0) return 'note'
  return null
}

/** The body `POST StoreTargets/{month}/Corrections` takes: only the figures that change. Call it unblocked. */
export function correctionBody(form: CorrectionForm, before: StValues): StCorrectionBody {
  const changed = changedFigures(form, before)
  const body: StCorrectionBody = {
    store: form.store.trim(),
    figures: changed === 'figure' ? {} : changed,
    reason: form.reason.trim(),
    note: form.note.trim(),
    acceptWarnings: form.acceptWarnings,
  }
  if (form.requestId) body.requestId = form.requestId
  return body
}
