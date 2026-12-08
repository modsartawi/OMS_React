/**
 * The shopper reading's figures as text (oms 1059, BackOffice spec 4952 "Privacy"): in core because the Shoppers page
 * (`features/analytics/shoppers`), the command center's category card and the promotion page's buyers (oms 1058) all
 * draw them, and features never import each other (`.claude/rules/feature-structure.md`).
 *
 * The server decides what is shown (`ShopperMinimumCount`): a count under the minimum arrives as `null` with `fewerThan`,
 * and is shown as words ("Fewer than 20"), never as a number; a count withheld so that it cannot be worked back by
 * subtraction arrives as `null` with `withheld`, and is shown as nothing. This module never works a hidden figure out.
 *
 * Words come from the `shoppers` namespace in the page's language (`shopperT`); group names and definitions are the
 * server's own (`groupNameIn`, `definitionIn`). Every result is one machine value or one sentence: the caller isolates it.
 */
import i18n from '@/core/i18n'
import type { ShopperDefinition } from '@/core/models/shoppers'
import { fsi } from '@/core/util/bidi'
import { formatFigure } from '@/core/util/number-format'

export type ShopperLang = 'en' | 'ar'

export const SHOPPERS_NS = 'shoppers'

/** A translator fixed to the `shoppers` namespace in `lang` (the page language, not the app's). */
export const shopperT = (lang: ShopperLang) => i18n.getFixedT(lang, SHOPPERS_NS)

export type ShopperT = ReturnType<typeof shopperT>

/** Anything with a count the server may have hidden. */
export interface ShopperCount {
  members: number | null
  fewerThan?: number | null
  withheld?: boolean
}

export type CountShown = { kind: 'count'; value: number } | { kind: 'fewer'; below: number } | { kind: 'withheld' }

/** How a count is shown: the count, "fewer than" the minimum, or nothing. */
export function countShown(figure: ShopperCount): CountShown {
  if (typeof figure.members === 'number') return { kind: 'count', value: figure.members }
  if (!figure.withheld && typeof figure.fewerThan === 'number') return { kind: 'fewer', below: figure.fewerThan }
  return { kind: 'withheld' }
}

/** The count as text: grouped digits, "Fewer than N" in words (N isolated), or `''` when withheld. */
export function countText(figure: ShopperCount, t: ShopperT): string {
  const shown = countShown(figure)
  return shown.kind === 'count' ? formatFigure(shown.value) : shown.kind === 'fewer' ? t('figure.fewerThan', { n: fsi(formatFigure(shown.below)) }) : ''
}

const isNumber = (value: number | null | undefined): value is number => typeof value === 'number' && Number.isFinite(value)

/** Money in SAR, to the riyal (`SAR 1,240,000`; the unit word on the locale's side, the number isolated); null (hidden or
 * none) is `''`. A sentence, not a machine value: draw it with `FigureText` (a `<bdi>`), never inside `Ltr`. */
export const sarText = (value: number | null | undefined, t: ShopperT): string =>
  isNumber(value) ? t('format.sar', { value: fsi(Math.round(value).toLocaleString('en-US')) }) : ''

/** A fraction as a percent with one decimal (`0.214` → `21.4%`); null is `''`. */
export const percentText = (share: number | null | undefined, t: ShopperT): string =>
  isNumber(share) ? t('format.percent', { value: fsi((share * 100).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })) }) : ''

/** The window sentence; without its data-as-of part when the server sent no date. */
export const windowText = (w: { windowFrom: string; windowTo: string; asOf: string }, t: ShopperT): string =>
  w.asOf
    ? t('window', { from: fsi(w.windowFrom), to: fsi(w.windowTo), asOf: fsi(w.asOf) })
    : t('windowOnly', { from: fsi(w.windowFrom), to: fsi(w.windowTo) })

/** A plain count that is never hidden (visits, receipts), grouped; null is `''`. */
export const figureText = (value: number | null | undefined): string => formatFigure(value)

/** The server's definition of `term` in `lang`; `''` when it sent none. */
export function definitionIn(definitions: readonly ShopperDefinition[] | undefined, term: string, lang: ShopperLang): string {
  const found = definitions?.find((d) => d.term === term)
  if (!found) return ''
  return (lang === 'ar' ? found.ar || found.en : found.en || found.ar) ?? ''
}

/** A group's name in `lang` as the server sent it, the other language's when blank, its code when both are. */
export function groupNameIn(group: { group: string; en: string; ar: string }, lang: ShopperLang): string {
  const [first, other] = lang === 'ar' ? [group.ar, group.en] : [group.en, group.ar]
  return first?.trim() ? first : other?.trim() ? other : group.group
}
