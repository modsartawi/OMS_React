import { useTranslation } from 'react-i18next'
import { Banknote, CreditCard, Globe, Repeat, ShieldAlert } from 'lucide-react'
import Ltr from '@/core/ui/Ltr'
import StatusBadge from '@/core/ui/StatusBadge'
import type { ConsoleAnswer, ConsoleTender } from './wire'
import { settlementSev } from './words'
import { Amount, Card, Empty, Facts, Mono, stamp } from './parts'

/**
 * The Tenders tab (ticket 1013; the prototype's `TendersTab`): one card per tender — type, amount, card brand, the card
 * number AS SERVED (the mirror's value is already masked; the console never unmasks), authorisation code, RRN, terminal,
 * settlement state, and any override with who and why.
 */
export default function TendersTab({ c }: { c: ConsoleAnswer }) {
  const { t } = useTranslation('pos-transactions')
  if (!c.tenders.length) return <Empty>{t('tenders.none')}</Empty>
  return (
    <div className="grid min-w-0 grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-3">
      {c.tenders.map((x) => (
        <TenderCard key={x.tenderNumber} x={x} currency={c.header.currency} />
      ))}
    </div>
  )
}

export function TenderIcon({ type }: { type: string }) {
  const I = type === 'CASH' ? Banknote : type === 'ONLINE' ? Globe : type === 'EXCHANGE_CREDIT' ? Repeat : CreditCard
  return <I className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
}

function TenderCard({ x, currency }: { x: ConsoleTender; currency: string }) {
  const { t } = useTranslation('pos-transactions')
  const mono = (k: string, v: string | null) => (v ? <Mono key={k}>{v}</Mono> : null)
  return (
    <Card
      title={
        <span className="flex items-center gap-1.5">
          <TenderIcon type={x.tenderType} /> {t('tenders.title', { n: x.tenderNumber, type: x.tenderType })}
        </span>
      }
      aside={x.settlementState ? <StatusBadge sev={settlementSev(x.settlementState)}>{x.settlementState}</StatusBadge> : undefined}
      className={x.isOverride ? 'border-attention-border' : ''}
    >
      <div className="flex items-baseline justify-between" data-tender={x.tenderNumber}>
        <span className="text-2xl">
          <Amount v={x.amount} currency={currency} strong />
        </span>
        <span className="flex gap-1">
          {x.isRefund && <StatusBadge sev="warn">{t('tenders.refund')}</StatusBadge>}
          {x.isParked && <StatusBadge sev="warn">{t('tenders.parked')}</StatusBadge>}
        </span>
      </div>
      <Facts
        cols={2}
        rows={[
          [t('tenders.card'), x.cardBrand ? <Ltr key="c">{[x.cardBrand, x.cardType].filter(Boolean).join(' · ')}</Ltr> : null],
          [t('tenders.cardNumber'), mono('n', x.cardNumber)],
          [t('tenders.entryMode'), mono('e', x.entryMode)],
          [t('tenders.wallet'), mono('w', x.walletProvider)],
          [t('tenders.authCode'), mono('a', x.authorizationCode)],
          [t('tenders.rrn'), mono('r', x.retrievalReferenceNumber)],
          [t('tenders.response'), mono('rc', x.responseCode)],
          [t('tenders.terminal'), mono('t', x.terminalId)],
          [t('tenders.merchant'), mono('m', x.merchantId)],
          [t('tenders.acquirer'), x.acquirerBank ? <bdi key="ab">{x.acquirerBank}</bdi> : null],
          [t('tenders.providerRef'), mono('p', x.providerTransactionId)],
          [t('tenders.reference'), mono('ref', x.referenceNumber)],
          [t('tenders.authorized'), x.authorizedAt ? <Ltr key="au">{stamp(x.authorizedAt)}</Ltr> : null],
          [t('tenders.recorded'), x.recordedAt ? <Ltr key="rec">{stamp(x.recordedAt)}</Ltr> : null],
          [t('tenders.changeGiven'), x.changeAmount ? <Amount key="ch" v={x.changeAmount} currency={currency} /> : null],
          [t('tenders.originalTender'), mono('ot', x.originalTenderReference)],
        ]}
      />
      {x.isOverride && (
        <div className="flex items-start gap-1.5 rounded-md bg-attention-050 px-2 py-1.5 text-xs text-attention-800">
          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
          <span>
            <bdi>{t('tenders.override', { status: x.overrideStatus ?? '', actor: x.overrideActorId ?? '', reason: x.overrideReason ?? '' })}</bdi>
          </span>
        </div>
      )}
    </Card>
  )
}
