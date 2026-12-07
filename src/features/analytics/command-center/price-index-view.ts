/**
 * The command center's price index, read for the page (oms 1046, BackOffice spec 4773): the category profile's price
 * section and the category manager's page draw every competitor line through these. Pure, and it computes no figure of
 * its own beyond what the server asked the web to do: an index is a share drawn with us at 100 (1.042 → `104.2`), and the
 * change against last week is `paidWeek - paidLastWeek`, only when both are known (BO 4776) — never 0 for unknown.
 */
import type { AnalyticsLabel } from '@/core/models/analytics'
import type { CcLang } from '@/core/models/command-center'
import type { CcPriceIndexLine } from '@/core/models/command-center-price-index'
import { fixed, points } from './format'
import type { CcT } from './lang'

/** The price command center (another feature: linked by its path, never imported). */
export const PRICE_ROOM_PATH = '/analytics/price-command-center'

/** The price command center on its Index tab: the profile's link. */
export const priceRoomIndexHref = (): string => `${PRICE_ROOM_PATH}?tab=index`

/**
 * The price command center's alerts, narrowed to one top-level category's OPEN alerts of every manager — what the page's
 * count counts (BO 4776: status OPEN, by category code, whoever owns them). The Alerts tab reads these keys on open.
 */
export const priceAlertsHref = (categoryCode: string): string =>
  `${PRICE_ROOM_PATH}?${new URLSearchParams({ tab: 'alerts', scope: 'all', state: 'open', category: categoryCode }).toString()}`

/** What an index says about the competitor: dearer than us (above 100), level, or cheaper than us (below 100). */
export type PriceTone = 'dearer' | 'level' | 'cheaper'

const isNumber = (value: number | null | undefined): value is number => typeof value === 'number' && Number.isFinite(value)

/** An index share drawn with us at 100, one decimal (`1.042` → `104.2`); unknown is `''`. */
export const indexText = (share: number | null | undefined): string => (isNumber(share) ? fixed(share * 100, 1) : '')

/** The tone of an index as it is SHOWN (one decimal), so a `100.0` is never called dearer or cheaper. */
export function priceTone(share: number | null | undefined): PriceTone | null {
  if (!isNumber(share)) return null
  const shown = Math.round(share * 1000) / 10
  return shown > 100 ? 'dearer' : shown < 100 ? 'cheaper' : 'level'
}

/** The change against last week, as a share difference (`paidWeek - paidLastWeek`); null unless both are known. */
export const weekChange = (line: Pick<CcPriceIndexLine, 'paidWeek' | 'paidLastWeek'>): number | null =>
  isNumber(line.paidWeek) && isNumber(line.paidLastWeek) ? line.paidWeek - line.paidLastWeek : null

/** The change in index points, signed (`+1.6 pts`); `''` when not known. */
export const weekChangeText = (line: Pick<CcPriceIndexLine, 'paidWeek' | 'paidLastWeek'>, t: CcT): string => {
  const change = weekChange(line)
  // Rounded to the shown decimal first, so a change that shows as 0.0 carries no sign.
  return change === null ? '' : points(Math.round(change * 1000) / 1000, t)
}

/** How a competitor line is drawn: its figures, or only the server's sentence (too few products, or none matched). */
export type PriceLineState = 'shown' | 'too-few' | 'not-available'

export const lineState = (line: Pick<CcPriceIndexLine, 'tooFew' | 'notAvailable'>): PriceLineState =>
  line.notAvailable ? 'not-available' : line.tooFew ? 'too-few' : 'shown'

/** A server sentence in the page language. */
export const inLang = (label: AnalyticsLabel | null | undefined, lang: CcLang): string => (label ? label[lang] || label.en : '')
