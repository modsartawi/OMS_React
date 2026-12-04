import { useTranslation } from 'react-i18next'
import { Check, X } from 'lucide-react'
import Ltr from '@/core/ui/Ltr'
import { conditionsAddUp } from './lines'
import type { ConsoleCondition, ConsoleLine } from './wire'
import { formatAmount } from './words'
import { Amount, Mono, Td, Th } from './parts'

/**
 * One line's pricing conditions (ticket 1013; the prototype's `ConditionTable`): step, type, name, rate, value, origin and
 * the promotion, BBY or coupon behind it. A percentage condition (`A`) shows its rate as a percent; any other its amount.
 */
export function ConditionTable({ rows, currency }: { rows: ConsoleCondition[]; currency: string }) {
  const { t } = useTranslation('pos-transactions')
  return (
    <table className="w-full table-fixed text-[0.8125rem]">
      <colgroup>
        <col className="w-12" />
        <col className="w-16" />
        <col />
        <col className="w-20" />
        <col className="w-24" />
        <col className="w-14" />
        <col className="w-40" />
      </colgroup>
      <thead>
        <tr>
          <Th>{t('conditions.step')}</Th>
          <Th>{t('conditions.type')}</Th>
          <Th>{t('conditions.name')}</Th>
          <Th end>{t('conditions.rate')}</Th>
          <Th end>{t('conditions.value')}</Th>
          <Th>{t('conditions.origin')}</Th>
          <Th>{t('conditions.reference')}</Th>
        </tr>
      </thead>
      <tbody>
        {rows.map((c) => (
          <tr key={`${c.stepNumber}-${c.conditionCounter}-${c.conditionType}`} className={c.isStatistical ? 'text-muted-foreground' : ''}>
            <Td>
              <Ltr>{c.stepNumber}</Ltr>
            </Td>
            <Td>
              <Mono>{c.conditionType}</Mono>
            </Td>
            <Td className="truncate">
              <bdi title={c.conditionName}>{c.conditionName}</bdi>
              {c.isStatistical && <span className="ms-1 text-[10px] uppercase">{t('conditions.statistical')}</span>}
            </Td>
            <Td end>
              <Ltr>{c.calculationType === 'A' ? `${c.conditionRate.toFixed(2)} %` : formatAmount(c.conditionRate, currency)}</Ltr>
            </Td>
            <Td end>
              <Amount v={Math.abs(c.conditionValue)} neg={c.conditionValue < 0} currency={currency} />
            </Td>
            <Td>
              <Mono>{c.conditionOrigin}</Mono>
            </Td>
            <Td className="truncate">
              {[
                c.promotionNumber && t('conditions.promo', { n: c.promotionNumber }),
                c.bbyNumber && t('conditions.bby', { n: c.bbyNumber }),
                c.promotionCouponCode && t('conditions.coupon', { n: c.promotionCouponCode }),
              ]
                .filter(Boolean)
                .map((s) => (
                  <span key={s as string} className="me-1.5">
                    <bdi>{s}</bdi>
                  </span>
                ))}
            </Td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** Whether the line's conditions explain its money (`./lines`): Σ priced = net, + VAT = grand total. */
export function AddsUp({ line, currency }: { line: ConsoleLine; currency: string }) {
  const { t } = useTranslation('pos-transactions')
  const s = conditionsAddUp(line)
  const args = { net: formatAmount(s.net, currency), vat: formatAmount(s.vat, currency), total: formatAmount(s.total, currency), line: formatAmount(line.grandTotal, currency) }
  return (
    <p className={'flex items-center gap-1 text-xs ' + (s.matches ? 'text-success-800' : 'text-danger-800')} data-adds-up={s.matches ? 'yes' : 'no'}>
      {s.matches ? <Check className="h-3.5 w-3.5" aria-hidden /> : <X className="h-3.5 w-3.5" aria-hidden />}
      <span>{s.matches ? t('conditions.addsUp', args) : t('conditions.doesNotAddUp', args)}</span>
    </p>
  )
}
