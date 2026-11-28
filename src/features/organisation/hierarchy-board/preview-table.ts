/**
 * "What OMS will show" (ticket 1002): the server's `OrgPreview` (every command's `…/Preview` twin) → the dialog's
 * table rows. Only the cells the server marks `changed`, store by store, capped at 40 with the rest counted; an empty
 * value is null so the table draws "(blank)"; the writer's exceptions are named apart. Pure.
 */
import type { OrgPreview } from './wire'

export const PREVIEW_CAP = 40

export interface PreviewRow {
  storeCode: string
  column: string
  /** null = empty (drawn "(blank)"). */
  before: string | null
  after: string | null
}

export interface PreviewTableModel {
  rows: PreviewRow[]
  /** Changed cells beyond the cap. */
  more: number
  /** Stores the writer would leave as they are, and why. */
  exceptions: { storeCode: string; exception: string }[]
}

const value = (v: string | null | undefined) => (v && v.trim() ? v : null)

export function previewRows(preview: OrgPreview, cap = PREVIEW_CAP): PreviewTableModel {
  const all = preview.stores.flatMap((s) =>
    s.columns.filter((c) => c.changed).map((c) => ({ storeCode: s.storeCode, column: c.column, before: value(c.before), after: value(c.after) })),
  )
  return {
    rows: all.slice(0, cap),
    more: Math.max(0, all.length - cap),
    exceptions: preview.stores.filter((s) => value(s.exception)).map((s) => ({ storeCode: s.storeCode, exception: s.exception as string })),
  }
}
