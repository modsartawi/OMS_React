import { useTranslation } from 'react-i18next'
import QRCode from 'react-qr-code'
import { User } from 'lucide-react'
import Ltr from '@/core/ui/Ltr'
import StatusBadge from '@/core/ui/StatusBadge'
import type { ConsoleAnswer } from './wire'
import { headerFlags, kindSev, kindText, originText, stateSev, stateText } from './words'
import { Amount, Facts, Mono, stamp } from './parts'

/**
 * The console's header card (ticket 1013, BackOffice spec 4695; the prototype's `HeaderCard`, layout B's compact form):
 * the receipt with its store, register, state and kind; opened/completed, operator and shift; the customer's loyalty;
 * the ZATCA invoice, sequential number and QR; the totals strip; and the flag chips.
 */
export default function HeaderCard({ c }: { c: ConsoleAnswer }) {
  const { t } = useTranslation('pos-transactions')
  const h = c.header
  const ret = h.isReturn
  const cur = h.currency
  const flags = headerFlags(c)
  const person = (id: string, name: string) => (name ? `${id} · ${name}` : id)
  const ended = h.state === 'Voided' ? t('header.voided') : h.status === 'SUSPENDED' ? t('header.suspended') : t('header.completed')

  const figures: [key: string, value: number, o: { neg?: boolean; strong?: boolean; hide?: boolean }][] = [
    ['gross', h.grossValue, {}],
    ['salesDiscount', h.salesDiscount, { neg: true, hide: !h.salesDiscount }],
    ['promotionDiscount', h.promotionDiscount, { neg: true, hide: !h.promotionDiscount }],
    ['couponDiscount', h.promotionCouponDiscount, { neg: true, hide: !h.promotionCouponDiscount }],
    ['net', h.netValue, {}],
    ['vat', h.taxValue, {}],
    [ret ? 'refundTotal' : 'grandTotal', h.grandTotal, { strong: true }],
    [ret ? 'refunded' : 'tendered', h.totalTendered, {}],
    ['change', h.totalChange, { hide: !h.totalChange }],
  ]

  return (
    <section className="@container flex min-w-0 flex-col gap-3 rounded-lg border border-border/60 bg-card p-4" data-pos-header="">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h1 className="text-lg font-semibold tracking-tight">
          <Mono className="text-lg">{h.receiptNumber}</Mono>
        </h1>
        <StatusBadge sev={stateSev(h.state)}>{stateText(t, h.state)}</StatusBadge>
        <StatusBadge sev={kindSev(h.kind)}>{kindText(t, h.kind)}</StatusBadge>
        {h.origin && <StatusBadge sev="mute">{originText(t, h.origin)}</StatusBadge>}
        <span className="text-sm text-muted-foreground">
          <Ltr>{h.storeId}</Ltr>
          {h.storeName && (
            <>
              {' · '}
              <bdi>{h.storeName}</bdi>
            </>
          )}
          {' · '}
          {t('header.register', { register: h.registerId })}
        </span>
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-4 @xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] @4xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto]">
        <Facts
          cols={2}
          rows={[
            [t('header.opened'), <Ltr key="o">{stamp(h.openedAt)}</Ltr>],
            [ended, h.completedAt || h.suspendedAt ? <Ltr key="c">{stamp(h.status === 'SUSPENDED' ? h.suspendedAt : h.completedAt)}</Ltr> : null],
            [t('header.operator'), h.operatorId ? <bdi key="op">{person(h.operatorId, h.operatorName)}</bdi> : null],
            [t('header.shift'), h.shiftId ? <Mono key="s">{h.shiftId}</Mono> : null],
            [t('header.transactionId'), <Mono key="id" className="text-[11px]">{h.transactionId}</Mono>],
          ]}
        />
        <div className="flex min-w-0 flex-col gap-1.5 rounded-md bg-muted/50 p-2.5 text-[0.8125rem]" data-pos-loyalty="">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
            <User className="h-3.5 w-3.5" aria-hidden /> {t('header.loyalty')}
          </div>
          {h.loyaltyMobile || h.loyaltyId ? (
            <Facts
              cols={2}
              rows={[
                [t('header.mobile'), h.loyaltyMobile ? <Mono key="m">{h.loyaltyMobile}</Mono> : null],
                [t('header.loyaltyId'), h.loyaltyId ? <Mono key="l">{h.loyaltyId}</Mono> : null],
                [t('header.tier'), h.loyaltyTier ? <Ltr key="t">{h.loyaltyTier}</Ltr> : null],
                [t('header.groups'), h.loyaltyGroups ? <Ltr key="g">{h.loyaltyGroups}</Ltr> : null],
                [t('header.verified'), h.loyaltyUnverified ? <StatusBadge key="u" sev="warn">{t('header.unverified')}</StatusBadge> : null],
              ]}
            />
          ) : (
            <span className="text-muted-foreground">{t('header.anonymous')}</span>
          )}
        </div>
        <Zatca c={c} />
      </div>

      <dl className="flex min-w-0 flex-wrap items-stretch gap-px overflow-hidden rounded-md border border-border/60 bg-border/60 text-[0.8125rem]" data-totals="">
        {figures
          .filter(([, , o]) => !o.hide)
          .map(([key, v, o]) => (
            <div key={key} className={'flex min-w-24 flex-1 flex-col gap-0.5 px-3 py-2 ' + (o.strong ? 'bg-primary-050 text-primary-800' : 'bg-card')}>
              <dt className="text-[11px] text-muted-foreground">{t(`money.${key}`)}</dt>
              <dd className={o.strong ? 'text-base' : ''}>
                <Amount v={v} currency={cur} neg={o.neg} strong={o.strong} />
              </dd>
            </div>
          ))}
      </dl>

      {flags.length > 0 && (
        <div className="flex flex-wrap items-center gap-2" data-pos-flags="">
          {flags.map((f) => (
            <StatusBadge key={f.key} sev={f.sev}>
              {f.count !== undefined ? t(`flag.${f.key}`, { count: f.count }) : t(`flag.${f.key}`)}
            </StatusBadge>
          ))}
        </div>
      )}
    </section>
  )
}

function Zatca({ c }: { c: ConsoleAnswer }) {
  const { t } = useTranslation('pos-transactions')
  const h = c.header
  if (!h.invoiceNumber)
    return <div className="flex w-48 flex-col justify-center rounded-md border border-dashed border-border p-2.5 text-xs text-muted-foreground">{t('header.noZatca')}</div>
  return (
    <div className="flex items-start gap-2.5 rounded-md border border-border/60 p-2.5 text-[0.8125rem]" data-pos-zatca="">
      {h.zatcaQrBase64 && (
        <div className="rounded bg-card p-1">
          <QRCode value={h.zatcaQrBase64} size={76} level="M" title={t('header.qr')} />
        </div>
      )}
      <div className="flex min-w-0 flex-col gap-1">
        <span className="text-[11px] text-muted-foreground">{h.isReturn ? t('header.zatcaCredit') : t('header.zatca')}</span>
        <Mono>{h.invoiceNumber}</Mono>
        {h.sequentialNumber !== null && (
          <>
            <span className="text-[11px] text-muted-foreground">{t('header.sequential')}</span>
            <Mono>{h.sequentialNumber}</Mono>
          </>
        )}
      </div>
    </div>
  )
}
