/**
 * The checklist master's pure rules (oms 1062, BackOffice spec 4966 / 4968). The server makes ONE new version per change
 * and reads a field left out as "leave it as it is", so an edit sends only what changed, an add sends every field (no
 * key), and an edit that changed nothing sends nothing (the server would refuse it `FV-CL-NOTHING`).
 */
import {
  FV_LEVELS,
  type FvChecklistItem,
  type FvChecklistSection,
  type FvChecklistVersion,
  type FvItemChange,
  type FvSectionChange,
} from '@/core/models/field-visits'

/** The widths on the server (`FvChecklistItem.Widths`, `FvChecklistSection.Widths`, the version's note). */
export const CL_TEXT_MAX = 400
export const CL_NAME_MAX = 200
export const CL_NOTE_MAX = 400

/** `;`-separated levels → the known ones, in the server's order. */
export function levelsOf(text: string): string[] {
  const named = new Set(text.split(';').map((l) => l.trim().toUpperCase()))
  return FV_LEVELS.filter((l) => named.has(l))
}

/** Levels → the server's text, in its order; none = '' = every level. */
export const levelsText = (levels: readonly string[]): string => FV_LEVELS.filter((l) => levels.includes(l)).join(';')

export interface ItemDraft {
  sectionKey: string
  /** null = keep its place (an add goes last). */
  sortOrder: number | null
  textEn: string
  textAr: string
  isCompulsory: boolean
  levels: string[]
  isRetired: boolean
}

export const itemDraftOf = (item: FvChecklistItem | null, sectionKey = ''): ItemDraft =>
  item
    ? { sectionKey: item.sectionKey, sortOrder: item.sortOrder, textEn: item.textEn, textAr: item.textAr, isCompulsory: item.isCompulsory, levels: levelsOf(item.levels), isRetired: item.isRetired }
    : { sectionKey, sortOrder: null, textEn: '', textAr: '', isCompulsory: false, levels: [], isRetired: false }

/** The change an item draft makes; null when it changes nothing. */
export function itemChangeOf(before: FvChecklistItem | null, draft: ItemDraft): FvItemChange | null {
  const textEn = draft.textEn.trim()
  const textAr = draft.textAr.trim()
  const levels = levelsText(draft.levels)
  if (!before)
    return {
      itemKey: '',
      sectionKey: draft.sectionKey,
      ...(draft.sortOrder !== null ? { sortOrder: draft.sortOrder } : {}),
      textEn,
      textAr,
      isCompulsory: draft.isCompulsory,
      levels,
      isRetired: draft.isRetired,
    }
  const change: FvItemChange = { itemKey: before.itemKey }
  if (draft.sectionKey !== before.sectionKey) change.sectionKey = draft.sectionKey
  if (draft.sortOrder !== null && draft.sortOrder !== before.sortOrder) change.sortOrder = draft.sortOrder
  if (textEn !== before.textEn.trim()) change.textEn = textEn
  if (textAr !== before.textAr.trim()) change.textAr = textAr
  if (draft.isCompulsory !== before.isCompulsory) change.isCompulsory = draft.isCompulsory
  if (levels !== levelsText(levelsOf(before.levels))) change.levels = levels
  if (draft.isRetired !== before.isRetired) change.isRetired = draft.isRetired
  return Object.keys(change).length > 1 ? change : null
}

export interface SectionDraft {
  sortOrder: number | null
  nameEn: string
  nameAr: string
  isRetired: boolean
}

export const sectionDraftOf = (section: FvChecklistSection | null): SectionDraft =>
  section
    ? { sortOrder: section.sortOrder, nameEn: section.nameEn, nameAr: section.nameAr, isRetired: section.isRetired }
    : { sortOrder: null, nameEn: '', nameAr: '', isRetired: false }

/** The change a section draft makes; null when it changes nothing. Retiring a section retires its items (server). */
export function sectionChangeOf(before: FvChecklistSection | null, draft: SectionDraft): FvSectionChange | null {
  const nameEn = draft.nameEn.trim()
  const nameAr = draft.nameAr.trim()
  if (!before) return { sectionKey: '', ...(draft.sortOrder !== null ? { sortOrder: draft.sortOrder } : {}), nameEn, nameAr, isRetired: draft.isRetired }
  const change: FvSectionChange = { sectionKey: before.sectionKey }
  if (draft.sortOrder !== null && draft.sortOrder !== before.sortOrder) change.sortOrder = draft.sortOrder
  if (nameEn !== before.nameEn.trim()) change.nameEn = nameEn
  if (nameAr !== before.nameAr.trim()) change.nameAr = nameAr
  if (draft.isRetired !== before.isRetired) change.isRetired = draft.isRetired
  return Object.keys(change).length > 1 ? change : null
}

export interface VersionRow {
  version: FvChecklistVersion
  /** Made by the change (or import) this page just sent. */
  made: boolean
  current: boolean
  /** The version the page shows whole. */
  shown: boolean
}

/** The versions list, newest first as the server sends it, each marked. */
export const versionRows = (versions: FvChecklistVersion[], madeId: string, shownId: string): VersionRow[] =>
  versions.map((version) => ({
    version,
    made: madeId !== '' && version.versionId === madeId,
    current: version.isCurrent,
    shown: version.versionId === shownId,
  }))
