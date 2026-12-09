/**
 * Wasfaty item blocks (BackOffice spec 5005, ticket 5012's wire contract; oms 1067), read field by field.
 *
 * Doors (cookie session, `BackOfficeScreen[<grant>, 03]`):
 * - `GET WasfatyWeb/ItemBlocks?storeCode=&itemNumber=` (`WasfatyItemBlockInquiry`) — both filters optional, exact match
 *   after trim + upper-case; the rows ordered by store, then item.
 * - `POST WasfatyWeb/ItemBlocks/Preview` (`WasfatyItemBlockImport`) body `{ text }` — writes nothing.
 * - `POST WasfatyWeb/ItemBlocks/Apply` (`WasfatyItemBlockImport`) body `{ text }` — re-validates; any invalid row refuses
 *   the WHOLE apply (`WIB-00001`), else one transaction in file order.
 *
 * The text is the file or the Excel paste: one row per line, `store <TAB> item [<TAB> X]`, `X` (any case) = unblock.
 */

type Obj = Record<string, unknown>
const obj = (v: unknown): Obj => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Obj) : {})
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
const str = (v: unknown): string => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '')
const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
const strOrNull = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null)

/** The most rows one apply takes (spec 5005 ruling R6; the door's `MaxRows`). The preview's own `cap` wins when sent. */
export const WASFATY_ITEM_BLOCK_CAP = 5000

/** The import doors' refusals (400, `errors[0].errorCode`). */
export const WASFATY_ITEM_BLOCK_ERRORS = {
  /** The file has invalid rows; nothing was applied (preview again for the list). */
  invalidRows: 'WIB-00001',
  /** The file has no rows. */
  noRows: 'WIB-00002',
} as const

export type ItemBlockAction = 'Block' | 'Unblock'
export type ItemBlockInvalidReason = 'OverCap' | 'WrongColumnCount' | 'UnknownStore' | 'EmptyItem'
export type ItemBlockOutcome = 'Blocked' | 'AlreadyBlocked' | 'Unblocked' | 'NotBlocked'

export const ITEM_BLOCK_INVALID_REASONS: readonly ItemBlockInvalidReason[] = ['OverCap', 'WrongColumnCount', 'UnknownStore', 'EmptyItem']
export const ITEM_BLOCK_OUTCOMES: readonly ItemBlockOutcome[] = ['Blocked', 'AlreadyBlocked', 'Unblocked', 'NotBlocked']

/** One store × item block. */
export interface ItemBlockRow {
  storeCode: string
  itemNumber: string
  /** `""` when the item has no ItemInfo row. */
  description: string
  blockedUser: string
  /** Local wall clock; null when the row carries none. */
  blockedTime: string | null
}

export interface ItemBlockPreviewRow {
  /** 1-based line of the text (blank lines counted). */
  line: number
  storeCode: string
  itemNumber: string
  action: ItemBlockAction
}

export interface ItemBlockInvalidRow {
  line: number
  /** The line as it was given. */
  text: string
  storeCode: string
  itemNumber: string
  /** The wire's reason; an unknown one is kept as sent so the page can show it rather than drop the row. */
  reason: string
}

export interface ItemBlockPreview {
  cap: number
  blockCount: number
  unblockCount: number
  rows: ItemBlockPreviewRow[]
  invalidRows: ItemBlockInvalidRow[]
}

export interface ItemBlockResultRow extends ItemBlockPreviewRow {
  outcome: string
}

export interface ItemBlockApplyResult {
  blockCount: number
  unblockCount: number
  blockedTime: string | null
  rows: ItemBlockResultRow[]
}

const action = (v: unknown): ItemBlockAction => (str(v) === 'Unblock' ? 'Unblock' : 'Block')

export function readItemBlockRows(v: unknown): ItemBlockRow[] {
  return arr(v).map((r) => {
    const o = obj(r)
    return {
      storeCode: str(o.storeCode),
      itemNumber: str(o.itemNumber),
      description: str(o.description),
      blockedUser: str(o.blockedUser),
      blockedTime: strOrNull(o.blockedTime),
    }
  })
}

const previewRow = (r: unknown): ItemBlockPreviewRow => {
  const o = obj(r)
  return { line: num(o.line), storeCode: str(o.storeCode), itemNumber: str(o.itemNumber), action: action(o.action) }
}

export function readItemBlockPreview(v: unknown): ItemBlockPreview {
  const o = obj(v)
  return {
    cap: num(o.cap) || WASFATY_ITEM_BLOCK_CAP,
    blockCount: num(o.blockCount),
    unblockCount: num(o.unblockCount),
    rows: arr(o.rows).map(previewRow),
    invalidRows: arr(o.invalidRows).map((r) => {
      const x = obj(r)
      return { line: num(x.line), text: str(x.text), storeCode: str(x.storeCode), itemNumber: str(x.itemNumber), reason: str(x.reason) }
    }),
  }
}

export function readItemBlockApplyResult(v: unknown): ItemBlockApplyResult {
  const o = obj(v)
  return {
    blockCount: num(o.blockCount),
    unblockCount: num(o.unblockCount),
    blockedTime: strOrNull(o.blockedTime),
    rows: arr(o.rows).map((r) => ({ ...previewRow(r), outcome: str(obj(r).outcome) })),
  }
}

/** Every item block list read sits under this prefix; an apply invalidates it. */
export const WASFATY_ITEM_BLOCKS_KEY = ['wasfaty', 'item-blocks'] as const
