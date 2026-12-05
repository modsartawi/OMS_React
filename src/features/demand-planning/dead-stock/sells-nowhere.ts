// oms 1052 (BackOffice spec 4802, ticket 4809): the items that sell nowhere, one list for each category manager, and
// the manager's mark. Pure: no React, no `t` — the page turns the keys returned here into words.
// A mark is a decision recorded, nothing more: no price changes, nothing is returned or written off by it.

import { ApiError, apiErrorCode } from '@/core/api'
import { deadStockAbsent } from '@/core/demand-planning-dead-stock'
import { DEAD_MARKS, type SellsNowhereItem, type SellsNowhereList } from '@/core/models/demand-planning-dead-stock'

/** The items a page asks for (the server's default; its most is 500). */
export const SELLS_NOWHERE_PAGE = 100

/** `?manager=`: the categories nobody manages, and every category (absent = the reader's own). */
export const MANAGER_NONE = 'none'
export const MANAGER_ALL = 'all'

/**
 * `?topCategory=` / `?classB=`: the items with no top-level / no second-level category. The category profile's word
 * (`DpSellsNowhere` takes it as the command center sends it); the page prints its own words for it, never the key.
 */
export const NO_CATEGORY = '(unclassified)'

/** `?mark=` beside one mark: not marked yet, marked with anything. */
export const MARK_FILTERS = ['unmarked', 'marked', ...DEAD_MARKS] as const

// ── The mark ───────────────────────────────────────────────────────────────────────────────────────────────────────

/** The most a mark's note may hold when the server does not say (`DpSellsNowhere.NoteWidth`, `DP-DEAD-NOTE`). */
export const MARK_NOTE_MAX = 200

/** The note's width: the server's (`noteWidth`), else 200. */
export const noteMax = (list: Pick<SellsNowhereList, 'noteWidth'> | undefined): number => (list?.noteWidth && list.noteWidth > 0 ? list.noteWidth : MARK_NOTE_MAX)

/**
 * Why a mark cannot be saved, else null: a mark of the server's list is required, a note is required with every mark
 * (decision C7), and the note is at most `max` characters after trimming (the server refuses a longer one, it never cuts).
 */
export function markBlock(input: { mark: string; note: string }, marks: readonly string[], max = MARK_NOTE_MAX): 'mark' | 'note' | 'noteTooLong' | null {
  if (!input.mark || !marks.includes(input.mark)) return 'mark'
  const note = input.note.trim()
  if (!note) return 'note'
  return note.length > max ? 'noteTooLong' : null
}

/**
 * Mark shows only for a reader holding the mark grant (`DemandPlanningDeadStock:06`) on a row the SERVER says they may
 * mark (`canMark`: the item's category is theirs or nobody's). The web never works out whose category it is.
 */
export function mayMark(item: Pick<SellsNowhereItem, 'canMark'>, canMark: boolean): boolean {
  return canMark && item.canMark === true
}

const MARKS: readonly string[] = DEAD_MARKS

/** A mark's key for its words (`mark.<key>`): the mark, `none` when not marked, `unknown` otherwise — never a raw code. */
export const markKey = (mark: string): string => (!mark ? 'none' : MARKS.includes(mark) ? mark : 'unknown')

/** Who made the current mark: their name when the server knows it, else their user id; '' when not marked. */
export function whoMarked(item: Pick<SellsNowhereItem, 'mark' | 'markedBy' | 'markedByName'>): string {
  if (!item.mark) return ''
  return (item.markedByName ?? '').trim() || (item.markedBy ?? '').trim()
}

/** Why the server refused a mark (BackOffice 4809's `DP-DEAD-*`), or `off` (the part's switch). */
export type MarkFailure = 'mark' | 'note' | 'notYours' | 'item' | 'off' | 'other'

const MARK_CODES: Record<string, MarkFailure> = {
  'DP-DEAD-MARK': 'mark',
  'DP-DEAD-NOTE': 'note',
  'DP-DEAD-NOT-YOURS': 'notYours',
  'DP-DEAD-ITEM': 'item',
}

/** The refusal's kind: the code is the error line's, else the refusal's `data.code`. */
export function markFailure(err: unknown): MarkFailure {
  if (deadStockAbsent(err)) return 'off'
  const data = err instanceof ApiError ? err.data : null
  const code = apiErrorCode(err) || (data && typeof data === 'object' && 'code' in data ? String((data as { code: unknown }).code) : '')
  return MARK_CODES[code] ?? 'other'
}

/** The list with the row the server answered in place of the one listed, the order unchanged; unchanged if not on the page. */
export function withItem(list: SellsNowhereList, row: SellsNowhereItem): SellsNowhereList {
  const at = list.items.findIndex((i) => i.item === row.item)
  if (at < 0) return list
  const items = [...list.items]
  items[at] = row
  return { ...list, items }
}

/** A holder's kind for its words: a store, a warehouse, or `unknown`. */
export const holderKey = (kind: string): 'store' | 'warehouse' | 'unknown' => (kind === 'store' || kind === 'warehouse' ? kind : 'unknown')

// ── The address ────────────────────────────────────────────────────────────────────────────────────────────────────

/** The list route's own filters. */
export interface SellsNowhereFilter {
  /** '' = the reader's own categories; a user id; `none`; `all`. */
  manager: string
  /** A C code. */
  category: string
  /** The category profile's keys (its link narrows the list by them). */
  topCategory: string
  classB: string
  /** '' = all; `unmarked`, `marked` or one mark. */
  mark: string
}

/** What the page opens on (`/demand-planning/dead-stock/sells-nowhere?manager=&category=&topCategory=&classB=&mark=&item=&page=`). */
export interface SellsNowhereTarget extends SellsNowhereFilter {
  /** The item whose holders are shown; ''. */
  item: string
  page: number
}

export function sellsNowhereTarget(params: URLSearchParams): SellsNowhereTarget {
  const get = (k: string) => (params.get(k) ?? '').trim()
  const mark = get('mark')
  const page = Number(get('page'))
  return {
    manager: get('manager'),
    category: get('category'),
    topCategory: get('topCategory'),
    classB: get('classB'),
    mark: (MARK_FILTERS as readonly string[]).includes(mark) ? mark : '',
    item: get('item'),
    page: Number.isInteger(page) && page > 0 ? page : 1,
  }
}

/** The filters the list and its workbook are asked with: the address's, without the item opened and the page. */
export function sellsNowhereFilter(target: SellsNowhereTarget): SellsNowhereFilter {
  return { manager: target.manager, category: target.category, topCategory: target.topCategory, classB: target.classB, mark: target.mark }
}
