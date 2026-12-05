// The Pushes page's rules (oms 1036, BackOffice 4716 / 4740 / 4741 / 4744). Pure: no React, no `t`.

import { apiErrorCode, apiErrorData, apiErrorMessage } from '@/core/api'
import { EXTRA_ORDER_REFUSALS } from '@/core/models/demand-planning-other-orders'
import {
  PUSH_REFUSALS,
  type PushBasis,
  type PushCheck,
  type PushGuardSettings,
  type PushLine,
  type PushPlan,
  type PushPlanBody,
  type PushResolution,
  type PushUploadProblem,
  type PushWarehouseStock,
} from '@/core/models/demand-planning-pushes'
import { MAX_LINES, REASON_MAX, parseLines } from './manual'

/** The longest plan name the server keeps (`DpPushPlan.Name`, NVARCHAR(100)). */
export const NAME_MAX = 100

/** The cover ceiling's bounds and default (`PushGuardSettings.CoverCeilingDays`). */
export const CEILING_MIN = 1
export const CEILING_MAX = 3650
export const CEILING_DEFAULT = 30

/** The MRP item as the server keeps it: no leading zeros. */
const itemKey = (item: string): string => item.trim().replace(/^0+(?=.)/, '')

// ---- the preview ---------------------------------------------------------------------------------------------------------

/**
 * The preview's rows: what the guards saw, one per store and item. A server before 4741 sends no checks: each line is then
 * sent as planned, with nothing known of its stock.
 */
export function previewRows(resolution: Pick<PushResolution, 'lines' | 'checks'>): PushCheck[] {
  if (resolution.checks && resolution.checks.length > 0) return resolution.checks
  return (resolution.lines ?? []).map((l) => ({
    store: l.store,
    item: l.item,
    plannedQty: l.qty,
    stock: 0,
    onTheWay: 0,
    averageSale: 0,
    daysOfCover: null,
    shelfMax: 0,
    qty: l.qty,
    outcome: 'Sent',
    reason: '',
    checkedTime: '',
  }))
}

export interface PreviewTotals {
  /** Stores in the plan. */
  stores: number
  /** Stores that get at least one unit. */
  getting: number
  /** Stores a guard skipped for every item. */
  skipped: number
  /** Stores with a line reduced. */
  reduced: number
  /** Units that would be sent. */
  units: number
  /** Units planned. */
  planned: number
}

/** The figures above the table, summed from the very rows under it. */
export function previewTotals(rows: readonly PushCheck[]): PreviewTotals {
  const stores = new Set<string>()
  const getting = new Set<string>()
  const reduced = new Set<string>()
  let units = 0
  let planned = 0
  for (const r of rows) {
    stores.add(r.store)
    if (r.qty > 0) getting.add(r.store)
    if (r.outcome === 'SentDifferentQuantity') reduced.add(r.store)
    units += r.qty
    planned += r.plannedQty
  }
  return { stores: stores.size, getting: getting.size, skipped: stores.size - getting.size, reduced: reduced.size, units, planned }
}

export interface ItemAgainstStock {
  /** The item as the rows name it. */
  item: string
  /** Units the guards would send of it, over every store. */
  units: number
  /** The warehouse's stock of it; null when not read. */
  stock: number | null
  /** Units past the warehouse's stock (0 when it holds enough, or is not known). */
  short: number
}

/**
 * Each item's units to send beside the supplying warehouse's stock (`warehouseStock` of the Resolve answer), in the rows'
 * order; null when the server sent no stock (the tile then compares with the units planned). Items are matched with their
 * leading zeros ignored.
 */
export function stockAgainst(rows: readonly PushCheck[], warehouseStock: readonly PushWarehouseStock[] | null | undefined): ItemAgainstStock[] | null {
  if (!warehouseStock) return null
  const stockOf = new Map(warehouseStock.map((w) => [itemKey(w.item), w.stock]))
  const byItem = new Map<string, ItemAgainstStock>()
  for (const r of rows) {
    const key = itemKey(r.item)
    const line = byItem.get(key) ?? { item: r.item, units: 0, stock: stockOf.get(key) ?? null, short: 0 }
    line.units += r.qty
    byItem.set(key, line)
  }
  return [...byItem.values()].map((l) => ({ ...l, short: l.stock === null ? 0 : Math.max(l.units - l.stock, 0) }))
}

/** A row's result: the store gets it, it is reduced, or it is skipped — with the guard's reason. */
export function rowResult(check: Pick<PushCheck, 'outcome' | 'reason'>): { kind: 'sent' | 'reduced' | 'skipped'; reason: string } {
  if (check.outcome === 'Skipped') return { kind: 'skipped', reason: check.reason }
  if (check.outcome === 'SentDifferentQuantity') return { kind: 'reduced', reason: check.reason }
  return { kind: 'sent', reason: '' }
}

/** The guards turned off, as the plan view names them (`Blocked`, `Cover`, `Shelf`); none for no settings. */
export function guardsOffOf(guards: PushGuardSettings | null | undefined): string[] {
  if (!guards) return []
  const off: string[] = []
  if (!guards.skipBlocked) off.push('Blocked')
  if (!guards.skipAboveCover) off.push('Cover')
  if (!guards.shelfMaximum) off.push('Shelf')
  return off
}

// ---- the form ------------------------------------------------------------------------------------------------------------

export interface PushForm {
  name: string
  warehouse: string
  storageLocation: string
  reason: string
  basis: PushBasis
  /** Typed lines: store, item, quantity per row. */
  linesText: string
  /** The lines an upload gave (null until a file is read). */
  uploaded: PushLine[] | null
  /** A rule's items: item and a whole number per row, in `ruleUnit`. */
  ruleItemsText: string
  ruleUnit: 'qty' | 'packs'
  clusters: number[]
  regions: string[]
  storesText: string
  rangedOnly: boolean
  skipBlocked: boolean
  skipAboveCover: boolean
  /** '' = the default ceiling. */
  ceilingText: string
  shelfMaximum: boolean
  /** Shelf maximums: item and a whole number per row; 0 = none. */
  shelfText: string
}

export const emptyForm = (): PushForm => ({
  name: '',
  warehouse: '',
  storageLocation: '',
  reason: '',
  basis: 'Lines',
  linesText: '',
  uploaded: null,
  ruleItemsText: '',
  ruleUnit: 'qty',
  clusters: [],
  regions: [],
  storesText: '',
  rangedOnly: true,
  skipBlocked: true,
  skipAboveCover: true,
  ceilingText: '',
  shelfMaximum: true,
  shelfText: '',
})

/** A saved plan back in the form (to change a draft). */
export function formOf(plan: PushPlan): PushForm {
  const guards = plan.guards ?? { skipBlocked: true, skipAboveCover: true, coverCeilingDays: CEILING_DEFAULT, shelfMaximum: true }
  const rule = plan.rule
  const lines = plan.stores.flatMap((s) => s.lines.map((l) => ({ store: s.store, item: l.item, qty: l.qty })))
  const packs = !!rule && rule.items.some((i) => i.packs > 0)
  return {
    ...emptyForm(),
    name: plan.name,
    warehouse: plan.warehouse,
    storageLocation: plan.storageLocation,
    reason: plan.reason,
    basis: plan.basis === 'Rule' ? 'Rule' : 'Lines',
    linesText: lines.map((l) => `${l.store}\t${l.item}\t${l.qty}`).join('\n'),
    ruleItemsText: rule ? rule.items.map((i) => `${i.item}\t${packs ? i.packs : i.qty}`).join('\n') : '',
    ruleUnit: packs ? 'packs' : 'qty',
    clusters: rule?.clusters ?? [],
    regions: rule?.regions ?? [],
    storesText: rule?.stores.join(', ') ?? '',
    rangedOnly: rule?.rangedOnly ?? true,
    skipBlocked: guards.skipBlocked,
    skipAboveCover: guards.skipAboveCover,
    ceilingText: String(guards.coverCeilingDays),
    shelfMaximum: guards.shelfMaximum,
    shelfText: plan.items
      .filter((i) => i.shelfMax > 0)
      .map((i) => `${i.item}\t${i.shelfMax}`)
      .join('\n'),
  }
}

/** Rows of "item and a whole number"; `bad` = 1-based numbers of the non-empty rows refused (a repeat item too). */
function parseItemNumbers(text: string, allowZero: boolean): { items: { item: string; n: number }[]; bad: number[] } {
  const items: { item: string; n: number }[] = []
  const bad: number[] = []
  const seen = new Set<string>()
  let row = 0
  for (const raw of text.split(/\r?\n/)) {
    if (raw.trim() === '') continue
    row++
    const parts = raw.split(/[\t,;\s]+/).filter((p) => p !== '')
    const ok = parts.length === 2 && /^\d+$/.test(parts[1]) && (allowZero || Number(parts[1]) > 0)
    const key = ok ? itemKey(parts[0]) : ''
    if (!ok || seen.has(key)) {
      bad.push(row)
      continue
    }
    seen.add(key)
    items.push({ item: parts[0], n: Number(parts[1]) })
  }
  return { items, bad }
}

/** A rule's items: each with a whole number above 0 (units or packs per store). */
export const parseRuleItems = (text: string) => parseItemNumbers(text, false)

/** Shelf maximums: 0 means none and is dropped. */
export function parseShelfMax(text: string): { items: { item: string; qty: number }[]; bad: number[] } {
  const { items, bad } = parseItemNumbers(text, true)
  return { items: items.filter((i) => i.n > 0).map((i) => ({ item: i.item, qty: i.n })), bad }
}

/** Stores named one by one: split on commas, spaces or lines, upper-cased, each once. */
export const parseStores = (text: string): string[] => [
  ...new Set(
    text
      .split(/[\s,;]+/)
      .map((s) => s.trim().toUpperCase())
      .filter((s) => s !== ''),
  ),
]

const ceilingOf = (text: string): number => (text.trim() === '' ? CEILING_DEFAULT : Number(text.trim()))

/** The ceiling text is a whole number of days within the bounds (or empty: the default). */
const ceilingOk = (text: string): boolean => {
  const ceiling = ceilingOf(text)
  return /^\d*$/.test(text.trim()) && Number.isInteger(ceiling) && ceiling >= CEILING_MIN && ceiling <= CEILING_MAX
}

export type FormBlock =
  | 'name'
  | 'nameTooLong'
  | 'warehouse'
  | 'reasonTooLong'
  | 'lines'
  | 'bad'
  | 'duplicate'
  | 'tooMany'
  | 'upload'
  | 'ruleItems'
  | 'ruleStores'
  | 'ceiling'
  | 'shelf'

/** Why the plan cannot be previewed or saved yet, or null when it can. */
export function formBlock(form: PushForm): FormBlock | null {
  if (form.name.trim() === '') return 'name'
  if (form.name.trim().length > NAME_MAX) return 'nameTooLong'
  if (form.warehouse.trim() === '') return 'warehouse'
  if (form.reason.trim().length > REASON_MAX) return 'reasonTooLong'
  if (form.basis === 'Lines') {
    const parsed = parseLines(form.linesText)
    if (parsed.bad.length > 0) return 'bad'
    if (parsed.duplicates.length > 0) return 'duplicate'
    if (parsed.lines.length === 0) return 'lines'
    if (parsed.lines.length > MAX_LINES) return 'tooMany'
  } else if (form.basis === 'Upload') {
    if (!form.uploaded || form.uploaded.length === 0) return 'upload'
  } else {
    if (form.clusters.length === 0 && form.regions.length === 0 && parseStores(form.storesText).length === 0) return 'ruleStores'
    const items = parseRuleItems(form.ruleItemsText)
    if (items.bad.length > 0 || items.items.length === 0) return 'ruleItems'
  }
  // A guard turned off: its box is disabled (the ceiling) or hidden (the shelf maximums), so it never blocks the form.
  if (form.skipAboveCover && !ceilingOk(form.ceilingText)) return 'ceiling'
  if (form.shelfMaximum && parseShelfMax(form.shelfText).bad.length > 0) return 'shelf'
  return null
}

/** The request the doors take (`PushPlanRequest`), from a form `formBlock` passed. */
export function planBody(form: PushForm): PushPlanBody {
  const ruleItems = parseRuleItems(form.ruleItemsText).items
  return {
    name: form.name.trim(),
    warehouse: form.warehouse.trim().toUpperCase(),
    storageLocation: form.storageLocation.trim().toUpperCase(),
    reason: form.reason.trim(),
    basis: form.basis,
    lines: form.basis === 'Lines' ? parseLines(form.linesText).lines : form.basis === 'Upload' ? (form.uploaded ?? []) : [],
    rule:
      form.basis === 'Rule'
        ? {
            clusters: [...form.clusters].sort((a, b) => a - b),
            regions: [...form.regions],
            stores: parseStores(form.storesText),
            storeListId: '',
            rangedOnly: form.rangedOnly,
            items: ruleItems.map((i) => (form.ruleUnit === 'packs' ? { item: i.item, qty: 0, packs: i.n } : { item: i.item, qty: i.n, packs: 0 })),
          }
        : null,
    guards: {
      skipBlocked: form.skipBlocked,
      skipAboveCover: form.skipAboveCover,
      coverCeilingDays: ceilingOk(form.ceilingText) ? ceilingOf(form.ceilingText) : CEILING_DEFAULT,
      shelfMaximum: form.shelfMaximum,
    },
    shelfMaximums: form.shelfMaximum ? parseShelfMax(form.shelfText).items : [],
  }
}

// ---- a saved plan --------------------------------------------------------------------------------------------------------

/**
 * What the reader may do with a plan. Approve: the approve grant, a draft, never its author (the server refuses
 * `DP-XO-OWN-APPROVAL`). Change: a draft. Cancel: a draft or an approved plan (lines already drawn stay drawn).
 */
export function planActions(
  plan: Pick<PushPlan, 'state' | 'author'>,
  user: string,
  grants: { canPlan: boolean; canApprove: boolean },
): { approve: boolean; edit: boolean; cancel: boolean } {
  const own = plan.author.trim().toLowerCase() === user.trim().toLowerCase()
  return {
    approve: grants.canApprove && plan.state === 'Draft' && !own,
    edit: grants.canPlan && plan.state === 'Draft',
    cancel: grants.canPlan && (plan.state === 'Draft' || plan.state === 'Approved'),
  }
}

// ---- refusals ------------------------------------------------------------------------------------------------------------

/** An upload's rows at fault (`DP-PUSH-UPLOAD`'s `data.rows`); none for any other failure. */
export function uploadProblems(err: unknown): PushUploadProblem[] {
  if (apiErrorCode(err) !== 'DP-PUSH-UPLOAD') return []
  const rows = (apiErrorData(err) as { rows?: unknown } | null)?.rows
  if (!Array.isArray(rows)) return []
  return rows.map((r: Partial<PushUploadProblem>) => ({
    row: Number(r?.row ?? 0),
    field: String(r?.field ?? ''),
    value: String(r?.value ?? ''),
    message: String(r?.message ?? ''),
  }))
}

const KNOWN = new Set<string>([...PUSH_REFUSALS, ...EXTRA_ORDER_REFUSALS])

/** The locale key of a refusal the page words itself (`push.refusal.<code>`), or null to show the server's sentence. */
export function pushRefusalKey(err: unknown): string | null {
  const code = apiErrorCode(err)
  return code && KNOWN.has(code) ? `push.refusal.${code}` : null
}

/** The refusals whose server sentence names what is wrong: the unknown stores, the unknown items, the line at fault. */
const NAMES_WHAT = new Set<string>(['DP-XO-STORE', 'DP-XO-ITEM', 'DP-XO-LINE'])

/**
 * A refusal as the page shows it: its own words (`key`, or null to show the server's sentence) and the server's sentence
 * beside them (`detail`) when that sentence names the bad stores, items or lines — so 300 typed lines with one unknown
 * store say which. '' when there is nothing to add.
 */
export function pushRefusal(err: unknown): { key: string | null; detail: string } {
  const key = pushRefusalKey(err)
  const said = apiErrorMessage(err, '')
  if (key === null) return { key, detail: said }
  return { key, detail: NAMES_WHAT.has(apiErrorCode(err) ?? '') ? said : '' }
}

// ---- the measure ---------------------------------------------------------------------------------------------------------

/** A share sold (0..1) as a whole percent. */
export const sharePercent = (share: number): string => String(Math.round((Number.isFinite(share) ? share : 0) * 100))
