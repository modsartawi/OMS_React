/**
 * The Care Connect console's addresses (ticket 4569; `app/insurance-routes.tsx` mounts them) and the pages a case links
 * out to. Pure.
 */

export const CARE_CONNECT_PATH = '/insurance/care-connect'
/** The manager's aging setting: a static leaf, ranked above `:documentNo`. */
export const CARE_CONNECT_SETTINGS_PATH = `${CARE_CONNECT_PATH}/settings`

/** One order's case. Escaped all the same. */
export const careConnectCasePath = (documentNo: string) => `${CARE_CONNECT_PATH}/${encodeURIComponent(documentNo)}`

/** A document number as an address may name one: letters, digits and dashes, at most 20. */
const DOCUMENT_NO = /^[A-Za-z0-9-]{1,20}$/

/**
 * The order number an address names, trimmed; null when it cannot be one — and a null is never asked for: the page says
 * the order is not found instead.
 */
export function documentNoOf(param: string | undefined): string | null {
  const typed = (param ?? '').trim()
  return DOCUMENT_NO.test(typed) ? typed : null
}

/** The existing order page (the document details screen). */
export const orderPagePath = (documentNo: string) => `/oms/document/${encodeURIComponent(documentNo)}`

/** The order page's document-family section (spec 3953, `#doc-family`). */
export const familyPath = (documentNo: string) => `${orderPagePath(documentNo)}#doc-family`

/** The Bupa line outcomes report (spec 3888) over the order's store and the day it was placed. */
export function outcomesPath(order: { storeCode: string; placedAt: string }): string {
  const day = /^\d{4}-\d{2}-\d{2}/.exec(order.placedAt ?? '')?.[0] ?? ''
  const p = new URLSearchParams()
  if (day) {
    p.set('from', day)
    p.set('to', day)
  }
  if (order.storeCode) p.set('store', order.storeCode)
  const q = p.toString()
  return q ? `/oms/bupa-line-outcomes?${q}` : '/oms/bupa-line-outcomes'
}

/** A family member's own web page (the server's `pageKind`), or null when no web page opens it. */
export function documentPagePath(doc: { no: string; pageKind: string | null }): string | null {
  if (!doc.no) return null
  if (doc.pageKind === 'delivery') return `/oms/delivery/${encodeURIComponent(doc.no)}`
  if (doc.pageKind === 'document') return orderPagePath(doc.no)
  return null
}
