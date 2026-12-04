import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import Button from '@/core/ui/Button'
import Ltr from '@/core/ui/Ltr'
import StatusBadge from '@/core/ui/StatusBadge'
import { consolePath } from './paths'
import type { ConsoleAnswer } from './wire'
import { settlementSev } from './words'
import { outcomeSev } from './IntegrationsTab'
import { LeftTable } from './ReturnsTab'
import { TenderIcon } from './TendersTab'
import { Amount, Card, Empty, Mono, Td, stamp } from './parts'

/**
 * The Overview tab (ticket 1013; the prototype's `OverviewTab`): the money breakdown, a tenders summary, and the key
 * moments the header carries; ticket 1014 adds the coupons, what is left to refund (a completed sale), and one badge per
 * integration and operation (red when it never succeeded). 1015 replaces the plain original / exchange links with the
 * connected rail's documents.
 */
export default function OverviewTab({ c, onTab }: { c: ConsoleAnswer; onTab: (tab: string) => void }) {
  const { t } = useTranslation('pos-transactions')
  const h = c.header
  const cur = h.currency
  const rows: [string, number, { strong?: boolean; neg?: boolean }][] = [
    ['gross', h.grossValue, {}],
    ['salesDiscount', h.salesDiscount, { neg: true }],
    ['promotionDiscount', h.promotionDiscount, { neg: true }],
    ['couponDiscount', h.promotionCouponDiscount, { neg: true }],
    ['net', h.netValue, { strong: true }],
    ['vat', h.taxValue, {}],
    [h.isReturn ? 'refundTotal' : 'grandTotal', h.grandTotal, { strong: true }],
    [h.isReturn ? 'refunded' : 'tendered', h.totalTendered, {}],
    ['change', h.totalChange, {}],
  ]
  const moments: [string, string | null][] = [
    ['momentOpened', h.openedAt],
    // The mirror keeps no suspended stamp: a suspended basket has only its opening.
    ['momentCompleted', h.status === 'SUSPENDED' ? null : h.completedAt],
  ]
  return (
    <div className="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(280px,1fr))] gap-3">
      <Card title={t('overview.money')} aside={<TabLink onClick={() => onTab('conditions')}>{t('tabs.conditions')}</TabLink>}>
        <table className="w-full text-[0.8125rem]">
          <tbody>
            {rows.map(([key, v, o]) => (
              <tr key={key} className={o.strong ? 'font-semibold' : ''}>
                <Td>{t(`money.${key}`)}</Td>
                <Td end>
                  <Amount v={v} currency={cur} neg={o.neg} />
                </Td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Card title={t('overview.tenders')} aside={<TabLink onClick={() => onTab('tenders')}>{t('tabs.tenders')}</TabLink>}>
        {c.tenders.length ? (
          <ul className="flex flex-col gap-1 text-[0.8125rem]">
            {c.tenders.map((x) => (
              <li key={x.tenderNumber} className="flex items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-1.5">
                  <TenderIcon type={x.tenderType} />
                  <Ltr>{x.tenderType}</Ltr>
                  {x.cardBrand && (
                    <span className="text-muted-foreground">
                      <Ltr>{x.cardBrand}</Ltr>
                    </span>
                  )}
                  {x.isRefund && <StatusBadge sev="warn">{t('tenders.refund')}</StatusBadge>}
                </span>
                <span className="flex items-center gap-2">
                  {x.settlementState && <StatusBadge sev={settlementSev(x.settlementState)}>{x.settlementState}</StatusBadge>}
                  <Amount v={x.amount} currency={cur} />
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>{t('overview.noTender')}</Empty>
        )}
      </Card>

      <Card title={t('overview.moments')}>
        <ol className="flex flex-col gap-1 text-[0.8125rem]">
          {moments
            .filter(([, at]) => at)
            .map(([key, at]) => (
              <li key={key} className="flex gap-2">
                <Mono className="shrink-0 text-muted-foreground">{stamp(at)}</Mono>
                <span>{t(`overview.${key}`)}</span>
              </li>
            ))}
        </ol>
        {h.originalTransactionId && (
          <p className="text-xs">
            {t('overview.returnOf')}{' '}
            <Link to={consolePath(h.originalTransactionId)} className="text-primary underline-offset-2 hover:underline">
              <Mono>{h.originalTransactionId}</Mono>
            </Link>
          </p>
        )}
        {h.exchangePairTransactionId && (
          <p className="text-xs">
            {t('overview.exchangePair')}{' '}
            <Link to={consolePath(h.exchangePairTransactionId)} className="text-primary underline-offset-2 hover:underline">
              <Mono>{h.exchangePairTransactionId}</Mono>
            </Link>
          </p>
        )}
      </Card>

      {c.coupons.length > 0 && (
        <Card title={t('overview.coupons')}>
          <ul className="flex flex-col gap-1 text-[0.8125rem]" data-coupons={c.coupons.length}>
            {c.coupons.map((x) => (
              <li key={x.couponNumber} className="flex items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-1.5">
                  <Mono>{x.couponCode}</Mono>
                  {x.materialNumber && (
                    <span className="truncate text-xs text-muted-foreground">
                      <Ltr>{x.materialNumber}</Ltr>
                    </span>
                  )}
                  {x.lineNumber !== null && <StatusBadge sev="mute">{t('audit.line', { n: x.lineNumber })}</StatusBadge>}
                </span>
                <span className="flex items-center gap-2">
                  {x.redeemState && <StatusBadge sev={x.redeemState === 'REDEEMED' ? 'ok' : 'warn'}>{x.redeemState}</StatusBadge>}
                  <Amount v={x.discount} currency={cur} neg />
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {!h.isReturn && h.state === 'Invoiced' && c.returns.leftToRefund.length > 0 && (
        <Card title={t('overview.returnable')} aside={<TabLink onClick={() => onTab('returns')}>{t('tabs.returns')}</TabLink>}>
          <LeftTable rows={c.returns.leftToRefund} currency={cur} compact />
        </Card>
      )}

      {c.integrations.attempts.length > 0 && (
        <Card title={t('overview.integrations')} aside={<TabLink onClick={() => onTab('integrations')}>{t('tabs.integrations')}</TabLink>}>
          <ul className="flex flex-wrap gap-1.5" data-integration-summary="">
            {integrationSummary(c).map((x) => (
              <li key={x.key}>
                <StatusBadge sev={x.sev}>
                  <Ltr>{x.tries > 1 ? `${x.key} ×${x.tries}` : x.key}</Ltr>
                </StatusBadge>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}

/** One badge per integration: green when it succeeded first time, amber after retries, red when it never did. */
function integrationSummary(c: ConsoleAnswer) {
  const groups = new Map<string, string[]>()
  for (const a of [...c.integrations.attempts].sort((x, y) => x.startedAt.localeCompare(y.startedAt))) {
    const key = a.integration
    groups.set(key, [...(groups.get(key) ?? []), a.outcome])
  }
  return [...groups].map(([key, outcomes]) => {
    const ok = outcomes.includes('SUCCEEDED')
    return { key, tries: outcomes.length, sev: ok ? (outcomes.length > 1 ? 'warn' : 'ok') : outcomeSev(outcomes[outcomes.length - 1]) } as const
  })
}

function TabLink({ onClick, children }: { onClick: () => void; children: string }) {
  return (
    <Button variant="link" onClick={onClick} className="text-xs">
      {children}
    </Button>
  )
}
