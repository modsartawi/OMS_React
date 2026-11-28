import type { ReactNode } from 'react'
import type { UseQueryResult } from '@tanstack/react-query'
import { formatValue } from '@/core/charts/format'
import type { CcLang } from '@/core/models/command-center'
import type { PromotionNote, PromotionReading, PromotionUplift } from '@/core/models/promotion-performance'
import Ltr from '@/core/ui/Ltr'
import StatusBadge from '@/core/ui/StatusBadge'
import { formatRange, fsi } from '@/core/util/bidi'
import type { PpT } from './lang'
import { verdictSeverity } from './uplift'

/** The baseline as a sentence names it ("the days just before"), from the block the figures were read against. */
export const baselineName = (u: PromotionUplift, t: PpT): string => t(`baseline.name.${u.baseline}`)

const text = (note: PromotionNote, lang: CcLang) => (lang === 'ar' ? note.ar : note.en)

/**
 * The verdict tile (BackOffice spec 4504 "Above the fold", ticket 4511; 4441 (10)): beside the five "Did it work?" tiles,
 * the uplift's verdict against the baseline it names. It reads the SAME uplift reading as the Uplift tab (the address's
 * baseline), so the headline and the tab never disagree. Without an uplift it gives the one-line reason; with a baseline
 * the history does not reach, it says so instead of a verdict.
 */
export default function VerdictTile({
  uplift,
  reason,
  lang,
  t,
}: {
  /** The uplift reading; undefined for a kind that has none. */
  uplift: UseQueryResult<PromotionReading> | undefined
  /** The server's "no uplift" reason, from either reading. */
  reason: PromotionNote | null
  lang: CcLang
  t: PpT
}) {
  const u = uplift?.data?.uplift ?? null
  const frame = (k: string, title: string, body: ReactNode) => (
    <div
      className={`flex min-w-0 flex-col gap-1 rounded-lg border-2 border-chart-1/60 bg-card p-3 ${uplift?.isPlaceholderData ? 'opacity-60' : ''}`}
      data-pp-tile="verdict"
      data-pp-verdict={k}
    >
      <span className="text-xs text-muted-foreground">{title}</span>
      {body}
    </div>
  )
  if (!uplift || (u && !u.offered) || (!u && reason && !uplift.isPending))
    return frame('none', t('verdict.titleNone'), <p className="text-xs">{reason ? <bdi>{text(reason, lang)}</bdi> : t('verdict.noUpliftKind')}</p>)
  if (uplift.isPending) return frame('loading', t('verdict.titleNone'), <p className="text-xs text-muted-foreground">{t('verdict.loading')}</p>)
  if (uplift.isError || !u) return frame('failed', t('verdict.titleNone'), <p className="text-xs text-muted-foreground">{t('verdict.failed')}</p>)
  const named = t('verdict.title', { baseline: baselineName(u, t) })
  const range = (
    <span className="text-xs text-muted-foreground">
      <Ltr>{formatRange(u.baselineFrom, u.baselineTo)}</Ltr>
    </span>
  )
  if (!u.baselineAvailable)
    return frame(
      'no-history',
      named,
      <>
        {range}
        <p className="text-xs">{t('verdict.noHistory')}</p>
      </>,
    )
  const judged = u.verdict && u.verdict.key !== 'too_little'
  return frame(
    u.verdict?.key ?? 'none',
    named,
    <>
      {range}
      <span className="text-base">
        <StatusBadge sev={verdictSeverity(u.verdict?.key)}>{u.verdict ? text(u.verdict, lang) : t('none')}</StatusBadge>
      </span>
      <span className="text-xs text-muted-foreground">
        {judged
          ? t('verdict.line', {
              extra: fsi(formatValue(u.extraSalesPerDay, 'SAR', lang)),
              change: fsi(u.change === null ? t('none') : signedShare(u.change, lang)),
            })
          : t('verdict.tooLittle')}
      </span>
      {judged && u.discountPerExtraRiyal !== null && (
        <span className="text-xs text-muted-foreground">
          {t('verdict.perExtraRiyal', { value: fsi(formatValue(u.discountPerExtraRiyal, 'SAR', lang)) })}
        </span>
      )}
      <span className="text-xs text-muted-foreground">{t('verdict.onSales')}</span>
    </>,
  )
}

/** A change written signed ("+100.0%"), Latin digits in every language. */
export const signedShare = (value: number, lang: CcLang): string =>
  new Intl.NumberFormat(`${lang}-u-nu-latn`, { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: 'exceptZero' }).format(value)
