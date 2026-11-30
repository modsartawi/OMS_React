/**
 * The case's banner and its button (ticket 4567, BackOffice spec 4563). Pure, and fed ONLY by the server's answer: each
 * invoice's `allowedAction` (BackOffice `WaseelSupportActions`, decided by `WaseelSupportService.AllowedActionFor` from our
 * rows and the live store read) picks the banner, and the Act grant decides whether its button may be pressed. The page
 * never decides the rule itself — an action it does not know offers nothing.
 *
 * | allowedAction      | tone | button     | pressable                                  |
 * |--------------------|------|------------|--------------------------------------------|
 * | `GiveBack`         | bad  | Give back  | with Act                                   |
 * | `ReturnInstead`    | warn | Give back  | never: the invoice completed, return it    |
 * | `VoidAtTill`       | warn | Give back  | never: still open on a till, void it there |
 * | `Settle`           | warn | Settle     | with Act, and a PENDING hand-over to name  |
 * | `Resend`           | bad  | Re-send    | with Act                                   |
 * | `StoreUnreachable` | bad  | Read again | always (a read)                            |
 * | `Nothing`          | ok   | —          |                                            |
 */
import { REFERRAL_ACTIONS, type ReferralAction, type ReferralCaseInvoice, type ReferralPendingAttempt } from '@/core/models/insurance-referral-support'
import type { Severity } from '@/core/ui/severity'

export type BannerButtonKind = 'giveBack' | 'settle' | 'resend' | 'readAgain'

/** Why a button is shown but cannot be pressed. */
export type DisabledWhy = 'needsAct' | 'completed' | 'openOnTill' | 'noAttempt'

export interface BannerButton {
  kind: BannerButtonKind
  enabled: boolean
  /** Null when it may be pressed. */
  why: DisabledWhy | null
}

export interface Banner {
  /** The server's action, or `unknown` for one the page has no words for. */
  action: ReferralAction | 'unknown'
  tone: Severity
  button: BannerButton | null
  trxNumber: string
  storeCode: string
}

const isAction = (v: string): v is ReferralAction => (REFERRAL_ACTIONS as readonly string[]).includes(v)

/** The PENDING attempts a settle may name: DISPENSE only (4566 refuses anything else with `NOT_A_HAND_OVER`). */
export const settleAttempts = (invoice: Pick<ReferralCaseInvoice, 'pendingAttempts'>): ReferralPendingAttempt[] =>
  invoice.pendingAttempts.filter((a) => a.action === 'DISPENSE')

const act = (kind: BannerButtonKind, canAct: boolean, blocked: DisabledWhy | null = null): BannerButton =>
  blocked ? { kind, enabled: false, why: blocked } : canAct ? { kind, enabled: true, why: null } : { kind, enabled: false, why: 'needsAct' }

/** One invoice's banner. */
export function bannerFor(invoice: Pick<ReferralCaseInvoice, 'allowedAction' | 'pendingAttempts' | 'trxNumber' | 'storeCode'>, canAct: boolean): Banner {
  const where = { trxNumber: invoice.trxNumber, storeCode: invoice.storeCode }
  const action = invoice.allowedAction
  if (!isAction(action)) return { action: 'unknown', tone: 'mute', button: null, ...where }
  switch (action) {
    case 'GiveBack':
      return { action, tone: 'bad', button: act('giveBack', canAct), ...where }
    case 'ReturnInstead':
      return { action, tone: 'warn', button: { kind: 'giveBack', enabled: false, why: 'completed' }, ...where }
    case 'VoidAtTill':
      return { action, tone: 'warn', button: { kind: 'giveBack', enabled: false, why: 'openOnTill' }, ...where }
    case 'Settle':
      return { action, tone: 'warn', button: act('settle', canAct, settleAttempts(invoice).length === 0 ? 'noAttempt' : null), ...where }
    case 'Resend':
      return { action, tone: 'bad', button: act('resend', canAct), ...where }
    case 'StoreUnreachable':
      return { action, tone: 'bad', button: { kind: 'readAgain', enabled: true, why: null }, ...where }
    case 'Nothing':
      return { action, tone: 'ok', button: null, ...where }
  }
}

/** The order the banners stand in: what support can do first, nothing to do last. */
const RANK: Record<Banner['action'], number> = {
  GiveBack: 0,
  Settle: 1,
  Resend: 2,
  StoreUnreachable: 3,
  VoidAtTill: 4,
  ReturnInstead: 5,
  unknown: 6,
  Nothing: 7,
}

/**
 * The case's banners: one per invoice that has something to say, in `RANK` order (stable). An invoice with nothing to do
 * says nothing beside another's banner; when every invoice (or none) has nothing to do, one "nothing to do" banner.
 */
export function caseBanners(invoices: readonly ReferralCaseInvoice[], canAct: boolean): Banner[] {
  const said = invoices
    .map((inv) => bannerFor(inv, canAct))
    .filter((b) => b.action !== 'Nothing')
    .map((b, i) => ({ b, i }))
    .sort((x, y) => RANK[x.b.action] - RANK[y.b.action] || x.i - y.i)
    .map(({ b }) => b)
  return said.length > 0 ? said : [{ action: 'Nothing', tone: 'ok', button: null, trxNumber: '', storeCode: '' }]
}
