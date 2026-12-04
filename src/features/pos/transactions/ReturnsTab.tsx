import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { ArrowLeftRight, Undo2 } from 'lucide-react'
import Ltr from '@/core/ui/Ltr'
import StatusBadge from '@/core/ui/StatusBadge'
import { consolePath } from './paths'
import type { ConsoleAnswer, LeftToRefund, RefundReservation, ReturnLineLink, ReturnTenderLink, TrxRef } from './wire'
import { kindSev, kindText, settlementSev, stateSev, stateText } from './words'
import { Amount, Card, Empty, Mono, Td, Th, stamp } from './parts'

/**
 * The Returns tab (ticket 1014; BackOffice spec 4695, door 4698 `returns` + `exchange`; the prototype's `ReturnsTab`).
 * - On a **sale**: what each item line has left to refund (quantity and money), each return against it as a card (receipt,
 *   store, date, amount, the lines, tenders and bonus-buy conditions it gave back; a voided or open one is marked as not
 *   counting), and the refund reservations still open against it.
 * - On a **return**: a banner, "This is a return of …", that opens the original; its own lines and tenders against the
 *   original's, the reservations open on the original, and what is left on the original.
 * - On an **exchange** leg: both legs, each opening the other.
 * Read-only: nothing here refunds.
 */
export default function ReturnsTab({ c }: { c: ConsoleAnswer }) {
  const { t } = useTranslation('pos-transactions')
  const r = c.returns
  const cur = c.header.currency
  return (
    <div className="flex min-w-0 flex-col gap-3" data-returns={r.original ? 'return' : 'sale'}>
      {r.original && <OriginalBanner original={r.original} currency={cur} />}
      {c.exchange && <ExchangeLegs c={c} />}
      {r.original ? (
        <>
          <Card title={t('returns.linesTitle')}>
            <LineLinks rows={r.lineLinks} original={r.original} currency={cur} />
          </Card>
          <Card title={t('returns.tendersTitle')}>
            <TenderLinks rows={r.tenderLinks} currency={cur} />
          </Card>
          <Reservations rows={r.reservations} currency={cur} />
          {r.leftToRefund.length > 0 && (
            <Card title={t('returns.leftOnOriginal', { receipt: r.original.receiptNumber })}>
              <LeftTable rows={r.leftToRefund} currency={cur} />
            </Card>
          )}
        </>
      ) : (
        <>
          <Card title={t('returns.leftTitle')}>
            <LeftTable rows={r.leftToRefund} currency={cur} />
          </Card>
          {r.returns.length === 0 && <Empty>{t('returns.none')}</Empty>}
          {r.returns.map((x) => (
            <Card
              key={x.transactionId}
              title={
                <span className="flex flex-wrap items-center gap-1.5">
                  <Undo2 className="h-3.5 w-3.5" aria-hidden />
                  {kindText(t, x.kind)}
                  <TrxLink id={x.transactionId}>{x.receiptNumber}</TrxLink>
                  {!x.counts && (
                    <span data-return-not-counted="">
                      <StatusBadge sev={stateSev(x.state)}>{t('returns.notCounted', { state: stateText(t, x.state) })}</StatusBadge>
                    </span>
                  )}
                </span>
              }
              aside={<Amount v={x.grandTotal} currency={cur} strong />}
            >
              <div data-return-card={x.transactionId} className="flex flex-col gap-2">
                <p className="text-xs text-muted-foreground">
                  <Ltr>{stamp(x.completedAt)}</Ltr> · {t('returns.meta', { store: x.storeId, register: x.registerId })} · <bdi>{x.operatorName || x.operatorId}</bdi>
                </p>
                <ul className="flex flex-col gap-0.5 text-[0.8125rem]">
                  {x.lines.map((k) => (
                    <li key={k.returnLineNumber} className="flex justify-between gap-2">
                      <span className="min-w-0 truncate">
                        {t('returns.lineOf', { line: k.originalLineNumber, qty: k.quantity })} · <bdi title={k.description}>{k.description}</bdi>
                      </span>
                      <Amount v={k.amount} currency={cur} />
                    </li>
                  ))}
                </ul>
                <div className="flex flex-wrap gap-1.5">
                  {x.tenders.map((k) => (
                    <StatusBadge key={k.returnTenderNumber} sev={settlementSev(k.settlementState)}>
                      <Ltr>{`${k.tenderType} ${k.amount.toFixed(2)} · ${k.settlementState}`}</Ltr>
                    </StatusBadge>
                  ))}
                </div>
                {x.conditions.length > 0 && (
                  <p className="text-xs text-muted-foreground" data-return-conditions={x.conditions.length}>
                    {t('returns.conditions', { n: x.conditions.length })}{' '}
                    <Ltr>{x.conditions.map((k) => `${k.originalLineNumber}/${k.conditionKey}`).join(', ')}</Ltr>
                  </p>
                )}
              </div>
            </Card>
          ))}
          <Reservations rows={r.reservations} currency={cur} />
        </>
      )}
    </div>
  )
}

export function TrxLink({ id, children }: { id: string; children: string }) {
  return (
    <Link to={consolePath(id)} className="text-primary underline-offset-2 hover:underline">
      <Mono>{children}</Mono>
    </Link>
  )
}

function OriginalBanner({ original, currency }: { original: TrxRef; currency: string }) {
  const { t } = useTranslation('pos-transactions')
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-attention-border bg-attention-050 px-3 py-2 text-sm" data-original-banner={original.transactionId}>
      <span className="font-medium">{t('returns.originalBanner')}</span>
      <TrxLink id={original.transactionId}>{original.receiptNumber}</TrxLink>
      <span className="text-muted-foreground">
        <Ltr>{`${original.storeId} · ${stamp(original.completedAt).slice(0, 16)}`}</Ltr>
      </span>
      <Amount v={original.grandTotal} currency={currency} strong />
      <Link to={consolePath(original.transactionId)} className="ms-auto text-xs text-primary underline-offset-2 hover:underline">
        {t('returns.openOriginal')}
      </Link>
    </div>
  )
}

function ExchangeLegs({ c }: { c: ConsoleAnswer }) {
  const { t } = useTranslation('pos-transactions')
  const h = c.header
  const self: TrxRef = { transactionId: h.transactionId, receiptNumber: h.receiptNumber, storeId: h.storeId, completedAt: h.completedAt, grandTotal: h.grandTotal, kind: h.kind, state: h.state }
  const pair = c.exchange?.pair ?? null
  const legs = [self, pair].sort((a, b) => (a?.kind === 'ExchangeReturn' ? -1 : b?.kind === 'ExchangeReturn' ? 1 : 0))
  return (
    <Card title={t('returns.exchangeTitle')} aside={<Mono className="text-xs text-muted-foreground">{c.exchange?.groupId}</Mono>}>
      <div className="flex flex-wrap items-stretch gap-2" data-exchange-legs={legs.filter(Boolean).length}>
        {legs.map((leg, i) => (
          <div key={leg?.transactionId ?? i} className="flex items-stretch gap-2">
            {i > 0 && <ArrowLeftRight className="h-4 w-4 self-center text-muted-foreground rtl:rotate-180" aria-hidden />}
            {leg ? (
              <div className={'flex min-w-48 flex-col gap-1 rounded-md border px-3 py-2 ' + (leg.transactionId === h.transactionId ? 'border-primary bg-primary-050' : 'border-border')} data-exchange-leg={leg.kind}>
                <span className="flex items-center gap-1.5">
                  <StatusBadge sev={kindSev(leg.kind)}>{kindText(t, leg.kind)}</StatusBadge>
                  {leg.transactionId === h.transactionId ? <span className="text-xs text-muted-foreground">{t('returns.thisLeg')}</span> : <StatusBadge sev={stateSev(leg.state)}>{stateText(t, leg.state)}</StatusBadge>}
                </span>
                {leg.transactionId === h.transactionId ? <Mono>{leg.receiptNumber}</Mono> : <TrxLink id={leg.transactionId}>{leg.receiptNumber}</TrxLink>}
                <Amount v={leg.grandTotal} currency={h.currency} strong />
              </div>
            ) : (
              <Empty>{t('returns.pairMissing')}</Empty>
            )}
          </div>
        ))}
      </div>
    </Card>
  )
}

/** What is left to refund, item line by item line: quantity, and the money given back and left. `compact` drops the money
 *  columns (the Overview card). */
export function LeftTable({ rows, currency, compact }: { rows: LeftToRefund[]; currency: string; compact?: boolean }) {
  const { t } = useTranslation('pos-transactions')
  if (rows.length === 0) return <Empty>{t('returns.noLines')}</Empty>
  return (
    <table className="w-full table-fixed text-[0.8125rem]" data-left-to-refund="">
      <colgroup>
        <col className="w-10" />
        <col />
        <col className="w-14" />
        <col className="w-20" />
        <col className="w-14" />
        {!compact && <col className="w-24" />}
        {!compact && <col className="w-24" />}
      </colgroup>
      <thead>
        <tr>
          <Th>{t('returns.line')}</Th>
          <Th>{t('returns.item')}</Th>
          <Th end>{t('returns.sold')}</Th>
          <Th end>{t('returns.returned')}</Th>
          <Th end>{t('returns.left')}</Th>
          {!compact && <Th end>{t('returns.refunded')}</Th>}
          {!compact && <Th end>{t('returns.amountLeft')}</Th>}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.lineNumber} className={r.left === 0 ? 'text-muted-foreground' : ''} data-left-line={r.lineNumber} data-left={r.left}>
            <Td>
              <Ltr>{r.lineNumber}</Ltr>
            </Td>
            <Td className="truncate">
              <bdi title={r.description}>{r.description}</bdi>
            </Td>
            <Td end>
              <Ltr>{r.sold}</Ltr>
            </Td>
            <Td end>
              <Ltr>{r.returned}</Ltr>
            </Td>
            <Td end>
              <span className={r.left === 0 ? '' : 'font-semibold'}>
                <Ltr>{r.left}</Ltr>
              </span>
            </Td>
            {!compact && <Td end>{r.amountReturned ? <Amount v={r.amountReturned} currency={currency} /> : ''}</Td>}
            {!compact && (
              <Td end>
                <Amount v={r.amountLeft} currency={currency} />
              </Td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function LineLinks({ rows, original, currency }: { rows: ReturnLineLink[]; original: TrxRef; currency: string }) {
  const { t } = useTranslation('pos-transactions')
  if (rows.length === 0) return <Empty>{t('returns.noLines')}</Empty>
  return (
    <table className="w-full table-fixed text-[0.8125rem]">
      <colgroup>
        <col className="w-20" />
        <col className="w-44" />
        <col />
        <col className="w-12" />
        <col className="w-24" />
      </colgroup>
      <thead>
        <tr>
          <Th>{t('returns.returnLine')}</Th>
          <Th>{t('returns.originalLine')}</Th>
          <Th>{t('returns.item')}</Th>
          <Th end>{t('returns.qty')}</Th>
          <Th end>{t('returns.amount')}</Th>
        </tr>
      </thead>
      <tbody>
        {rows.map((k) => (
          <tr key={k.returnLineNumber}>
            <Td>
              <Ltr>{k.returnLineNumber}</Ltr>
            </Td>
            <Td className="truncate">
              <TrxLink id={original.transactionId}>{`${original.receiptNumber} / ${k.originalLineNumber}`}</TrxLink>
            </Td>
            <Td className="truncate">
              <bdi title={k.description}>{k.description}</bdi>
            </Td>
            <Td end>
              <Ltr>{k.quantity}</Ltr>
            </Td>
            <Td end>
              <Amount v={k.amount} currency={currency} />
            </Td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function TenderLinks({ rows, currency }: { rows: ReturnTenderLink[]; currency: string }) {
  const { t } = useTranslation('pos-transactions')
  if (rows.length === 0) return <Empty>{t('returns.noTenders')}</Empty>
  return (
    <table className="w-full text-[0.8125rem]">
      <thead>
        <tr>
          <Th>{t('returns.returnTender')}</Th>
          <Th>{t('returns.originalTender')}</Th>
          <Th>{t('returns.state')}</Th>
          <Th end>{t('returns.amount')}</Th>
        </tr>
      </thead>
      <tbody>
        {rows.map((k) => (
          <tr key={k.returnTenderNumber}>
            <Td>
              <Ltr>{`${k.returnTenderNumber} · ${k.tenderType}`}</Ltr>
            </Td>
            <Td>
              <Ltr>{k.originalTenderNumber}</Ltr>
            </Td>
            <Td>{k.settlementState && <StatusBadge sev={settlementSev(k.settlementState)}>{k.settlementState}</StatusBadge>}</Td>
            <Td end>
              <Amount v={k.amount} currency={currency} />
            </Td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** The refund reservations still open against the sale (the door serves only the unreleased ones, as `HELD`): when, by
 *  whom, and how much money each holds. */
function Reservations({ rows, currency }: { rows: RefundReservation[]; currency: string }) {
  const { t } = useTranslation('pos-transactions')
  return (
    <Card title={t('returns.reservations', { n: rows.length })}>
      {rows.length ? (
        <table className="w-full table-fixed text-[0.8125rem]" data-reservations={rows.length}>
          <colgroup>
            <col />
            <col />
            <col className="w-24" />
            <col className="w-20" />
          </colgroup>
          <thead>
            <tr>
              <Th>{t('returns.reserved')}</Th>
              <Th>{t('returns.reservedBy')}</Th>
              <Th end>{t('returns.amount')}</Th>
              <Th>{t('returns.state')}</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.reservationId} title={r.reservationId} data-reservation={r.reservationId}>
                <Td className="truncate">
                  <Ltr>{stamp(r.reservedAt)}</Ltr>
                </Td>
                <Td className="truncate">
                  <Ltr>{r.reservedBy}</Ltr>
                </Td>
                <Td end>
                  <Amount v={r.amount} currency={currency} />
                </Td>
                <Td>
                  <StatusBadge sev={r.state === 'HELD' ? 'warn' : 'mute'}>{r.state}</StatusBadge>
                </Td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <Empty>{t('returns.reservationsNone')}</Empty>
      )}
    </Card>
  )
}
