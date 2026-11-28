/**
 * The page's two readings as two coloured tabs (BackOffice spec 4504 "The page", 4447 decision 2): Uplift (teal, ticket
 * 4511) and Against another run (purple, ticket 4513). Pure: which tab opens and whether the Uplift tab is offered; the
 * panels are registered in `./tab-registry`.
 *
 * The page opens on Uplift for a bonus buy, and on Against another run for a coupon, a bank card discount or a web
 * promotion — those have no uplift, so their Uplift tab is greyed (4447). An address that names a tab wins when that tab
 * can be opened.
 */
import type { CcLang } from '@/core/models/command-center'
import type { PromotionFound } from '@/core/models/promotion-performance'
import type { PpState, PpTab } from '@/core/promotion-performance-routes'
import type { PpT } from './lang'

/** What every tab panel is handed (`./tab-registry`): the promotion open, the address, the language, and the notes the
 * page already showed under the tiles (a panel shows the rest of its reading's notes, so a note is said once). */
export interface PpTabProps {
  promotion: PromotionFound
  state: PpState
  lang: CcLang
  t: PpT
  shownNotes: readonly string[]
}

/** The tabs, in strip order. */
export const PP_TABS: readonly PpTab[] = ['uplift', 'runs']

/** Why a tab cannot be opened, or null when it can: `kind` (no uplift for this kind), `none` (a bonus buy whose uplift the
 * server does not offer: basket-wide, no item list; 4516) or `later` (its ticket has not landed). */
export type PpTabClosed = 'kind' | 'none' | 'later' | null

/** Only a bonus buy (and its promotion number) has an uplift (4441 (3)); every kind is read against another run. 4516:
 * `upliftOffered` false (the uplift reading answered "not offered") greys a bonus buy's Uplift tab too. */
export function tabClosed(tab: PpTab, kind: string, built: (tab: PpTab) => boolean, upliftOffered = true): PpTabClosed {
  if (tab === 'uplift' && kind !== 'bonus_buy') return 'kind'
  if (tab === 'uplift' && !upliftOffered) return 'none'
  return built(tab) ? null : 'later'
}

/** The tab that opens: the address's when it can be opened, else Uplift for a bonus buy, else Against another run. */
export function openTab(asked: PpTab | undefined, kind: string, built: (tab: PpTab) => boolean, upliftOffered = true): PpTab {
  if (asked && tabClosed(asked, kind, built, upliftOffered) === null) return asked
  return tabClosed('uplift', kind, built, upliftOffered) === null ? 'uplift' : 'runs'
}
