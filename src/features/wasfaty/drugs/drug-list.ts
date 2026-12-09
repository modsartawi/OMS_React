/**
 * The Wasfaty drug list's pure reading (oms 1069): the address, the client-side search and filter over the whole list,
 * which action applies to the selected drug, and how an action's answer replaces the drug's rows. No React, no `t`.
 */
import type { WasfatyDrugRow } from '@/core/models/wasfaty-drugs'
import type { DrugAction } from './api'

/** Which rows the list shows, beside the search. */
export type DrugShow = 'all' | 'blocked' | 'needReview'

const SHOWS: readonly DrugShow[] = ['all', 'blocked', 'needReview']

/** The page as the address holds it: `?q=<search>&show=<filter>&drug=<drugId>&item=<itemNumber>`. */
export interface DrugListAddress {
  q: string
  show: DrugShow
  /** The selected row (drugId + itemNumber), or null. */
  drug: number | null
  item: string
}

export function drugListFromParams(params: URLSearchParams): DrugListAddress {
  const show = params.get('show') as DrugShow | null
  const n = Number(params.get('drug'))
  const drug = Number.isInteger(n) && n > 0 ? n : null
  return {
    q: params.get('q') ?? '',
    show: show !== null && SHOWS.includes(show) ? show : 'all',
    drug,
    item: drug !== null ? (params.get('item') ?? '') : '',
  }
}

export function drugListToParams(a: DrugListAddress): URLSearchParams {
  const p = new URLSearchParams()
  if (a.q.trim()) p.set('q', a.q)
  if (a.show !== 'all') p.set('show', a.show)
  if (a.drug !== null) {
    p.set('drug', String(a.drug))
    if (a.item) p.set('item', a.item)
  }
  return p
}

/** A row's key: one drug may have several rows (the view joins ItemInfo on SfdaCode). */
export const drugRowId = (r: Pick<WasfatyDrugRow, 'drugId' | 'itemNumber'>) => `${r.drugId}|${r.itemNumber}`

/** The text a search reads on each row: ids, codes and names, case-insensitively. */
const SEARCHED: readonly (keyof WasfatyDrugRow)[] = [
  'drugId',
  'itemNumber',
  'tradeName',
  'genericName',
  'genericCode',
  'description',
  'sfdaCode',
  'wasfatyDrugCode',
  'ingredients',
  'company',
]

/** The rows the list shows: every whitespace-separated word of `q` in one of the searched fields, and the `show` filter. */
export function filterDrugs(rows: readonly WasfatyDrugRow[], q: string, show: DrugShow): WasfatyDrugRow[] {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  return rows.filter((r) => {
    if (show === 'blocked' && !r.blocked) return false
    if (show === 'needReview' && !r.needReview) return false
    if (words.length === 0) return true
    const text = SEARCHED.map((k) => String(r[k] ?? '')).join('\n').toLowerCase()
    return words.every((w) => text.includes(w))
  })
}

/** The selected row of the list as read, or null (gone, or none selected). */
export function selectedDrug(rows: readonly WasfatyDrugRow[], a: Pick<DrugListAddress, 'drug' | 'item'>): WasfatyDrugRow | null {
  if (a.drug === null) return null
  return rows.find((r) => r.drugId === a.drug && r.itemNumber === a.item) ?? rows.find((r) => r.drugId === a.drug) ?? null
}

/**
 * Which actions apply to the selected drug — WPF's own checks, read before the door is asked: Block only when not
 * blocked, Unblock only when blocked, Review only when it needs review. Nothing selected: none.
 */
export function drugActions(row: WasfatyDrugRow | null): Record<DrugAction, boolean> {
  if (row === null) return { block: false, unblock: false, review: false }
  return { block: !row.blocked, unblock: row.blocked, review: row.needReview }
}

/**
 * The list after an action: the drug's rows replaced by the door's fresh rows, in place (where the first of them stood),
 * every other row untouched. An empty answer removes the drug.
 */
export function withFreshDrugRows(rows: readonly WasfatyDrugRow[], drugId: number, fresh: readonly WasfatyDrugRow[]): WasfatyDrugRow[] {
  const at = rows.findIndex((r) => r.drugId === drugId)
  const others = rows.filter((r) => r.drugId !== drugId)
  if (at < 0) return [...others, ...fresh]
  const before = rows.slice(0, at).filter((r) => r.drugId !== drugId).length
  return [...others.slice(0, before), ...fresh, ...others.slice(before)]
}
