import type { ReactNode } from 'react'
import { formatValue } from '@/core/charts/format'
import type { CcLang } from '@/core/models/command-center'
import type { PromotionCouponBlock, PromotionCouponCount } from '@/core/models/promotion-performance'
import Ltr from '@/core/ui/Ltr'
import { formatCount, formatPair, formatParts, fsi } from '@/core/util/bidi'
import type { PpT } from './lang'

const said = (c: PromotionCouponCount, lang: CcLang) => (lang === 'ar' ? c.ar : c.en)

function Count({ k, label, children }: { k: string; label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 rounded-md border border-border/60 p-2" data-pp-coupon-count={k}>
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-base font-semibold">{children}</span>
    </div>
  )
}

function Lines({ title, lines, k, lang }: { title: string; lines: PromotionCouponCount[]; k: 'refused' | 'mismatch'; lang: CcLang }) {
  return (
    <section className="flex min-w-0 flex-col gap-1">
      <h4 className="text-xs font-semibold text-muted-foreground">{title}</h4>
      <ul className="flex flex-col text-sm">
        {lines.map((line) => (
          <li
            key={line.key}
            className="flex items-baseline justify-between gap-3 border-b border-border/40 py-1 last:border-b-0"
            {...{ [`data-pp-${k}`]: line.key }}
          >
            <bdi className="min-w-0">{said(line, lang)}</bdi>
            <span className={`shrink-0 font-medium ${line.count === 0 ? 'text-muted-foreground' : ''}`}>
              <Ltr>{formatValue(line.count, 'count', lang)}</Ltr>
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

/**
 * The coupon's Codes drill-down (BackOffice spec 4504 "Drill-downs", ticket 4516; the block is BO 4514's
 * `PromotionCouponBlock`, decided in 4444): the counts the shape allows (a code list its codes issued, used and the rate;
 * a shared code its net uses against the cap), the refused tries by reason, the five mismatch lines (always all five),
 * and the online use by channel. A code typed in the find box opens it, with that code expanded on top. Every figure is
 * the server's; the page divides nothing. Ticket 4517's drill-down frame may later host it; it reads only its props.
 */
export default function CouponCodes({ block, lang, t, inFrame = false }: { block: PromotionCouponBlock; lang: CcLang; t: PpT; inFrame?: boolean }) {
  const n = (v: number | null) => (v === null ? t('none') : formatValue(v, 'count', lang))
  const share = (v: number | null) => (v === null ? t('none') : formatValue(v, 'share', lang))
  const onlineInvoices = block.online.reduce((sum, c) => sum + c.invoices, 0)
  return (
    // 4517: inside the drill-down frame it is the open Codes drill-down (no card of its own).
    <details open={inFrame || Boolean(block.code)} className={inFrame ? '' : 'rounded-lg border border-border/60 bg-card p-4'} data-pp-codes>
      <summary className="cursor-pointer text-sm font-semibold">
        {t('codes.title')}{' '}
        <span className="text-xs font-normal text-muted-foreground">
          {t(`codes.shape.${block.shape}`)}{' '}
          <Ltr>{block.material && block.material !== '(none)' ? formatPair(block.template, block.material) : block.template}</Ltr>
        </span>
      </summary>
      <div className="flex flex-col gap-4 pt-3">
        {block.code && (
          <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1 rounded-md border-2 border-chart-1/60 p-3 text-sm" data-pp-code-expanded={block.code.code}>
            <span className="font-semibold">
              {t('codes.code')} <Ltr>{block.code.code}</Ltr>
            </span>
            <span>
              {t('codes.net')}: <Ltr>{formatValue(block.code.netRedemptions, 'count', lang)}</Ltr>
            </span>
            <span>
              {t('codes.refusedTries')}: <Ltr>{formatValue(block.code.refusedTries, 'count', lang)}</Ltr>
            </span>
          </div>
        )}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          <Count k="codesIssued" label={t('codes.codesIssued')}>
            <Ltr>{n(block.codesIssued)}</Ltr>
          </Count>
          <Count k="codesUsed" label={t('codes.codesUsed')}>
            <Ltr>{n(block.codesUsed)}</Ltr>
          </Count>
          <Count k="rate" label={t('codes.rate')}>
            <Ltr>{share(block.redemptionRate)}</Ltr>
          </Count>
          <Count k="net" label={t('codes.net')}>
            <Ltr>{n(block.netRedemptions)}</Ltr>
            <span className="block text-xs font-normal text-muted-foreground">
              {t('codes.netOf', { redeems: fsi(formatValue(block.redemptions, 'count', lang)), refunds: fsi(formatValue(block.refunds, 'count', lang)) })}
            </span>
          </Count>
          <Count k="cap" label={t('codes.cap')}>
            {block.cap === null ? (
              t('codes.noCap')
            ) : (
              <>
                <Ltr>{formatCount(n(block.usesToDate), n(block.cap))}</Ltr>
                <span className="block text-xs font-normal text-muted-foreground">
                  <Ltr>{share(block.capUsedShare)}</Ltr>
                </span>
              </>
            )}
          </Count>
          <Count k="online" label={t('codes.online')}>
            <Ltr>{formatValue(onlineInvoices, 'count', lang)}</Ltr>
            <span className="block text-xs font-normal text-muted-foreground">
              {block.online.length === 0 ? (
                t('codes.onlineNone')
              ) : (
                <Ltr>{formatParts(block.online.map((c) => formatPair(c.channel, formatValue(c.invoices, 'count', lang))))}</Ltr>
              )}
            </span>
          </Count>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Lines
            k="refused"
            lang={lang}
            title={t('codes.refusedBy', { total: fsi(formatValue(block.refusedTriesTotal, 'count', lang)) })}
            lines={block.refusedTries}
          />
          <Lines k="mismatch" lang={lang} title={t('codes.mismatches')} lines={block.mismatches} />
        </div>
      </div>
    </details>
  )
}
