/**
 * The command center's figures as text (oms 1017): the server sends raw numbers (BackOffice `CommandCenter*`), and the
 * page only formats them — Latin digits, grouped, as figures are drawn across the app. It computes no figure.
 *
 * The ONE set of figure helpers of the feature (review of 1016/1017): the unit words — "SAR", the percent sign, "pts",
 * "min" — are the locale's (`format.*`, i18n-zero-literal), so each helper takes the page's translator. The result is one
 * machine value: the caller isolates it once (`Ltr` in JSX, `fsi()` inside a `t()` sentence, nothing in a grid cell).
 */
import { formatFigure } from '@/core/util/number-format'
import type { CcT } from './lang'

const isNumber = (value: number | null | undefined): value is number => typeof value === 'number' && Number.isFinite(value)

/** A fixed number of decimals, grouped (`1,240,000`, `61.40`). Non-numeric is `''`. */
export const fixed = (value: number | null | undefined, decimals = 0): string =>
  isNumber(value) ? value.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) : ''

/** Money in SAR, to the riyal unless asked for halalas (`SAR 1,240,000`, `SAR 61.40`); the unit word is the locale's. */
export const sar = (value: number | null | undefined, t: CcT, decimals = 0): string =>
  isNumber(value) ? t('format.sar', { value: fixed(value, decimals) }) : ''

/** A change in SAR to the riyal, signed (`SAR +750`, `SAR -250`, `SAR 0`); null (not known) is `''`, never 0 (oms 1052). */
export const sarChange = (value: number | null | undefined, t: CcT): string => {
  if (!isNumber(value)) return ''
  // Whole riyals, half away from zero; a change under half a riyal is 0, never -0.
  const riyal = Math.sign(value) * Math.round(Math.abs(value)) || 0
  return t('format.sar', { value: riyal > 0 ? `+${fixed(riyal)}` : fixed(riyal) })
}

/** A fraction as a percent with one decimal (`0.914` → `91.4%`); null is `''`. */
export const percent = (share: number | null | undefined, t: CcT): string =>
  isNumber(share) ? t('format.percent', { value: fixed(share * 100, 1) }) : ''

/** Points text with its sign: `+` when above zero as shown; a difference that rounds to zero reads `0.0`, never `-0.0`. */
const signedPoints = (text: string): string => {
  const plain = text.replace(/^-(?=0\.0$)/, '')
  return plain === '0.0' || plain.startsWith('-') ? plain : `+${plain}`
}

/** A difference of two fractions in percentage points, signed (`0.034` → `+3.4 pts`, `-0.0001` → `0.0 pts`). */
export const points = (difference: number | null | undefined, t: CcT): string =>
  isNumber(difference) ? t('format.points', { value: signedPoints(fixed(difference * 100, 1)) }) : ''

/** Minutes, whole (`42 min`). */
export const minutes = (value: number | null | undefined, t: CcT): string => (isNumber(value) ? t('format.minutes', { value: fixed(value) }) : '')

/** A count, grouped (`1,210`). */
export const count = (value: number | null | undefined): string => formatFigure(value)
