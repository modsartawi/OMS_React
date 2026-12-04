/**
 * The store card's fields (BackOffice spec 4682, ticket 4686), one line each: what the form draws and what a save sends.
 * Five fields are picked from a managed list (region, KSA region, city, network, store type); a card editor adds a value
 * to a list, and a value in use is retired on the server, never deleted. Later tickets add their own blocks beside this
 * table (4687 the map pin, 4688 the dated open / close) rather than lines in it.
 */
import type { StoreCardSave, StoreCardView } from './api'

/** A managed list, as the server's `StoreCardLists` spells it. */
export type ListKind = 'Region' | 'KSARegion' | 'City' | 'Network' | 'StoreType'

/** One value of a managed list (`GET StoreCardWeb/Lists`). */
export interface ListValue {
  kind: ListKind
  value: string
  retired: boolean
}

/** The card's text fields and its one flag - each a key of both the view and the save. */
export type TextKey =
  | 'name'
  | 'address1'
  | 'address2'
  | 'phone1'
  | 'phone2'
  | 'regionAreaName'
  | 'region'
  | 'ksaRegion'
  | 'city'
  | 'storeAddress'
  | 'country'
  | 'networkID'
  | 'storeType'
  | 'storeSubType'
  | 'storeClinicType'
  | 'salesOrganization'
  | 'documentCurrency'
  | 'bmStore'
export type CardKey = TextKey | 'wasfatyRefill'

export interface CardField {
  key: CardKey
  /** `text` an input, `list` a picker of its list, `flag` a yes / no. */
  kind: 'text' | 'list' | 'flag'
  list?: ListKind
  /** The column's width on the server (the save clamps to it too). */
  maxLength?: number
  /** Where the value lives: `Store` (the store master) or the card (`StoreCard` -> OMS `StoreArea`). */
  group: 'store' | 'place' | 'type'
  /** A code, drawn left-to-right. */
  code?: boolean
}

export const CARD_FIELDS: readonly CardField[] = [
  { key: 'name', kind: 'text', maxLength: 100, group: 'store' },
  { key: 'address1', kind: 'text', maxLength: 100, group: 'store' },
  { key: 'address2', kind: 'text', maxLength: 100, group: 'store' },
  { key: 'phone1', kind: 'text', maxLength: 100, group: 'store', code: true },
  { key: 'phone2', kind: 'text', maxLength: 100, group: 'store', code: true },
  { key: 'region', kind: 'list', list: 'Region', maxLength: 30, group: 'place' },
  { key: 'ksaRegion', kind: 'list', list: 'KSARegion', maxLength: 30, group: 'place' },
  { key: 'city', kind: 'list', list: 'City', maxLength: 30, group: 'place' },
  { key: 'regionAreaName', kind: 'text', maxLength: 255, group: 'place' },
  { key: 'storeAddress', kind: 'text', maxLength: 255, group: 'place' },
  { key: 'country', kind: 'text', maxLength: 255, group: 'place' },
  { key: 'networkID', kind: 'list', list: 'Network', maxLength: 30, group: 'type', code: true },
  { key: 'storeType', kind: 'list', list: 'StoreType', maxLength: 30, group: 'type', code: true },
  { key: 'storeSubType', kind: 'text', maxLength: 255, group: 'type' },
  { key: 'storeClinicType', kind: 'text', maxLength: 255, group: 'type' },
  { key: 'wasfatyRefill', kind: 'flag', group: 'type' },
  { key: 'salesOrganization', kind: 'text', maxLength: 50, group: 'type', code: true },
  { key: 'documentCurrency', kind: 'text', maxLength: 50, group: 'type', code: true },
  { key: 'bmStore', kind: 'text', maxLength: 30, group: 'type', code: true },
]

/** The form's working copy: every field's value. */
export type CardDraft = Record<TextKey, string> & { wasfatyRefill: boolean }

export function draftOf(card: StoreCardView): CardDraft {
  const draft = { wasfatyRefill: card.wasfatyRefill } as CardDraft
  for (const f of CARD_FIELDS) if (f.key !== 'wasfatyRefill') draft[f.key] = card[f.key] ?? ''
  return draft
}

/** The save: the store code and only the fields whose (trimmed) value differs from the card's. */
export function changesOf(card: StoreCardView, draft: CardDraft): StoreCardSave {
  const save: StoreCardSave = { storeCode: card.storeCode }
  for (const f of CARD_FIELDS) {
    if (f.key === 'wasfatyRefill') {
      if (draft.wasfatyRefill !== card.wasfatyRefill) save.wasfatyRefill = draft.wasfatyRefill
      continue
    }
    const value = draft[f.key].trim()
    if (value !== (card[f.key] ?? '').trim()) save[f.key] = value
  }
  return save
}

export interface ListOption {
  value: string
  retired: boolean
  /** The card holds a value its list does not (a legacy spelling): shown so it is not lost, until a list value is picked. */
  unlisted?: boolean
}

/** A picker's options: the card's own value first when it is retired or unlisted, then the active values A-Z. */
export function listOptions(values: readonly ListValue[], kind: ListKind, current: string): ListOption[] {
  const active = values
    .filter((v) => v.kind === kind && !v.retired)
    .map((v) => v.value)
    .sort((a, b) => a.localeCompare(b))
  const options: ListOption[] = active.map((value) => ({ value, retired: false }))
  const now = current.trim()
  if (now === '' || active.includes(now)) return options
  const retired = values.some((v) => v.kind === kind && v.retired && v.value === now)
  return [retired ? { value: now, retired: true } : { value: now, retired: false, unlisted: true }, ...options]
}

/** What adding a typed value does: pick the list's own spelling when it already holds it, else add it; blank does nothing. */
export function newListValue(
  values: readonly ListValue[],
  kind: ListKind,
  typed: string,
): { action: 'pick' | 'add'; value: string } | { action: 'blank' } {
  const value = typed.trim()
  if (value === '') return { action: 'blank' }
  const same = values.find((v) => v.kind === kind && !v.retired && v.value.toLowerCase() === value.toLowerCase())
  return same ? { action: 'pick', value: same.value } : { action: 'add', value }
}
