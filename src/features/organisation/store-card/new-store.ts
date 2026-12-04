/**
 * The store card page's "New store" (BackOffice spec 4682, ticket 4691: `StoreNewStoreWebEndpoints.cs`): the form's working
 * copy, what it still lacks, and the one request that creates the store - `Store` (the template's till settings, payment
 * types and machines), its card, its planned open date and OMS's `StoreArea` row.
 */
import type { StoreCardSave } from './api'
import { CARD_FIELDS, type CardDraft } from './card-fields'

export interface NewStoreRequest {
  storeCode: string
  templateStore: string
  /** The planned open date (`yyyy-MM-dd`, local - no-utc-time): in store lists and to the channels from this day. */
  openDate: string
  latitude: number | null
  longitude: number | null
  card: StoreCardSave
}

export interface NewStoreResult {
  storeCode: string
  machines: string[]
  paymentTypes: string[]
  /** The `Stores:Compat:StoreRow` target's mode for this run: `On` wrote the row, `Off` / `CompareOnly` only reported it. */
  storeRowMode: '' | 'Off' | 'CompareOnly' | 'On'
  storeRowWritten: boolean
  onSaveFailed: boolean
}

export interface NewStoreForm {
  storeCode: string
  templateStore: string
  openDate: string
  latitude: string
  longitude: string
  draft: CardDraft
}

export type NewStoreProblem = 'storeCode' | 'storeCodeInvalid' | 'name' | 'templateStore' | 'openDate' | 'location'

/**
 * A store code as the server takes it (review R5): exactly four letters or digits - the sync console's format
 * (`SyncConsoleReads.StoreCodeFormat`, `^[A-Z0-9]{4}$`), one rule for every new store.
 */
export const STORE_CODE_LENGTH = 4
const CODE = /^[A-Z0-9]{4}$/

export function emptyNewStore(): NewStoreForm {
  const draft = { wasfatyRefill: false } as CardDraft
  for (const f of CARD_FIELDS) if (f.key !== 'wasfatyRefill') draft[f.key] = ''
  return { storeCode: '', templateStore: '', openDate: '', latitude: '', longitude: '', draft }
}

const codeOf = (form: NewStoreForm) => form.storeCode.trim().toUpperCase()

const number = (typed: string): number | null => {
  const t = typed.trim()
  if (t === '') return null
  const n = Number(t)
  return Number.isFinite(n) ? n : NaN
}

/** What the form still lacks, in the form's order; empty = it can be sent. */
export function newStoreProblems(form: NewStoreForm): NewStoreProblem[] {
  const problems: NewStoreProblem[] = []
  const code = codeOf(form)
  if (code === '') problems.push('storeCode')
  else if (!CODE.test(code)) problems.push('storeCodeInvalid')
  if (form.draft.name.trim() === '') problems.push('name')
  if (form.templateStore.trim() === '') problems.push('templateStore')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(form.openDate)) problems.push('openDate')
  const lat = number(form.latitude)
  const lng = number(form.longitude)
  if (lat !== null || lng !== null) {
    const valid =
      lat !== null && lng !== null && !Number.isNaN(lat) && !Number.isNaN(lng)
      && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0)
    if (!valid) problems.push('location')
  }
  return problems
}

/** The request: the code upper-cased, the point (or none), and only the card fields filled in. */
export function newStoreBody(form: NewStoreForm): NewStoreRequest {
  const storeCode = codeOf(form)
  const card: StoreCardSave = { storeCode }
  for (const f of CARD_FIELDS) {
    if (f.key === 'wasfatyRefill') {
      if (form.draft.wasfatyRefill) card.wasfatyRefill = true
      continue
    }
    const value = form.draft[f.key].trim()
    if (value !== '') card[f.key] = value
  }
  return {
    storeCode,
    templateStore: form.templateStore.trim(),
    openDate: form.openDate,
    latitude: number(form.latitude),
    longitude: number(form.longitude),
    card,
  }
}

/**
 * Review R9: the template picker's choices - the whole store master, narrowed by the picker's own search (code or name),
 * the chosen one always kept so the select never loses it.
 */
export function templateOptions<T extends { storeCode: string; name: string }>(all: readonly T[], search: string, chosen: string): T[] {
  const q = search.trim().toLowerCase()
  if (q === '') return [...all]
  return all.filter((s) => s.storeCode === chosen || s.storeCode.toLowerCase().includes(q) || s.name.toLowerCase().includes(q))
}

/** What happened to OMS's `StoreArea` row: written (target On), reported only (Off / CompareOnly), or the run failed. */
export function storeRowOutcome(result: Pick<NewStoreResult, 'storeRowMode' | 'storeRowWritten' | 'onSaveFailed'>):
  'written' | 'reported' | 'failed' {
  if (result.onSaveFailed) return 'failed'
  return result.storeRowMode === 'On' ? 'written' : 'reported'
}
