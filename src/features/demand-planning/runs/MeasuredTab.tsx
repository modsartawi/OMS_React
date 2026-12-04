import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Trans, useTranslation } from 'react-i18next'
import { apiErrorMessage } from '@/core/api'
import { transfersAbsent } from '@/core/demand-planning-transfers'
import type { MeasuredTotal, MeasuredTrip } from '@/core/models/demand-planning-transfers'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import StatusBadge from '@/core/ui/StatusBadge'
import type { Severity } from '@/core/ui/severity'
import { num } from './DpGrid'
import { measureProblem, percent, soldBeyond } from './measured'
import { TRANSFERS_KEY, transfersApi } from './transfers-api'

const NS = 'demand-planning-runs'

const READING: Record<string, Severity> = { sold: 'ok', onshelf: 'warn', notreceived: 'mute' }
const sev = (reading: string): Severity => READING[reading] ?? 'mute'
const dayOf = (value: string | null | undefined): string => (value ?? '').slice(0, 10)

/**
 * The Proposals page's measured tab (oms 1039, BackOffice 4753): each received transfer, eight weeks after its receipt,
 * with the share of its quantity the receiving store sold — by trip and by item — and the totals by case. The days are
 * the days the trips were measured (empty: the server's 12 weeks to today); the page's store narrows it.
 */
export default function MeasuredTab({ store }: { store: string }) {
  const { t } = useTranslation(NS)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const query = { from, to, store }
  const measured = useQuery({ queryKey: [...TRANSFERS_KEY, 'measured', query], queryFn: () => transfersApi.measured(query), retry: false })
  const data = measured.data
  const problem = data ? measureProblem(data) : ''

  return (
    <div className="flex flex-col gap-4" data-dp-measured="">
      <div className="flex flex-wrap items-end gap-3">
        <Field label={t('proposals.measured.from')}>
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-fit" data-dp-measured-from="" />
        </Field>
        <Field label={t('proposals.measured.to')}>
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-fit" data-dp-measured-to="" />
        </Field>
        <p className="text-xs text-muted-foreground">{t('proposals.measured.note')}</p>
      </div>

      {transfersAbsent(measured.error) ? (
        <p className="text-sm text-muted-foreground" data-dp-measured-off="">
          {t('proposals.measured.off')}
        </p>
      ) : measured.error ? (
        <ErrorBanner
          className="p-2.5"
          title={t('proposals.measured.failedTitle')}
          message={apiErrorMessage(measured.error, t('proposals.failed'))}
        />
      ) : !data ? (
        <p className="text-sm text-muted-foreground">{t('proposals.loading')}</p>
      ) : (
        <>
          {problem && (
            <p className="text-xs" data-dp-measured-problem="">
              {t(`proposals.measured.week.${data.status === "failed" ? "failed" : "waiting"}`)}{' '}
              {problem !== 'failed' && <bdi>{problem}</bdi>}
            </p>
          )}
          {data.totals.length > 0 && (
            <div className="flex flex-wrap gap-3" data-dp-measured-totals="">
              {data.totals.map((total) => (
                <Total key={total.case} total={total} />
              ))}
            </div>
          )}
          {data.trips.length === 0 ? (
            <p className="text-sm text-muted-foreground" data-dp-measured-empty="">
              {t('proposals.measured.empty')}
            </p>
          ) : (
            data.trips.map((trip) => <MeasuredCard key={trip.tripId} trip={trip} />)
          )}
        </>
      )}
    </div>
  )
}

function Total({ total }: { total: MeasuredTotal }) {
  const { t } = useTranslation(NS)
  return (
    <section
      className="flex min-w-[14rem] flex-1 flex-col gap-1 rounded-lg border border-border/60 bg-card p-3 text-xs"
      data-dp-measured-total={total.case}
    >
      <h3 className="text-sm font-semibold">{t(`proposals.measured.case.${total.case}`, { defaultValue: total.case })}</h3>
      <p>
        <Trans
          t={t}
          i18nKey="proposals.measured.totalShare"
          values={{ share: percent(total.share), sold: num(total.soldQty), received: num(total.receivedQty) }}
          components={{ p: <Ltr />, s: <Ltr />, r: <Ltr /> }}
        />
      </p>
      <p className="text-muted-foreground">
        <Trans
          t={t}
          i18nKey="proposals.measured.totalTrips"
          values={{
            trips: String(total.trips),
            sold: String(total.sold),
            onShelf: String(total.onShelf),
            notReceived: String(total.notReceived),
          }}
          components={{ t: <Ltr />, s: <Ltr />, o: <Ltr />, n: <Ltr /> }}
        />
      </p>
    </section>
  )
}

function MeasuredCard({ trip }: { trip: MeasuredTrip }) {
  const { t } = useTranslation(NS)
  return (
    <section
      className="flex min-w-0 flex-col gap-2.5 rounded-lg border border-border/60 bg-card p-4"
      data-dp-measured-trip={trip.tripId}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h3 className="text-sm font-semibold">
            <Trans
              t={t}
              i18nKey="proposals.measured.title"
              values={{ giver: trip.giver, receiver: trip.receiver }}
              components={{ g: <Ltr />, r: <Ltr /> }}
            />
          </h3>
          <p className="text-xs text-muted-foreground">
            {t(`proposals.measured.case.${trip.case}`, { defaultValue: trip.case })}
            {' · '}
            <Trans
              t={t}
              i18nKey={trip.receiptDocument ? 'proposals.measured.received' : 'proposals.measured.receivedNoDoc'}
              values={{ at: dayOf(trip.receivedAt), doc: trip.receiptDocument }}
              components={{ a: <Ltr />, d: <Ltr /> }}
            />
            {' · '}
            <Trans
              t={t}
              i18nKey="proposals.measured.window"
              values={{ from: dayOf(trip.windowFrom), to: dayOf(trip.windowTo) }}
              components={{ f: <Ltr />, t: <Ltr /> }}
            />
          </p>
        </div>
        <span className="flex flex-wrap items-center gap-2" data-dp-measured-reading={trip.reading}>
          <span className="text-sm font-semibold">
            <Trans
              t={t}
              i18nKey="proposals.measured.share"
              values={{ share: percent(trip.share), sold: num(trip.soldQty), received: num(trip.receivedQty) }}
              components={{ p: <Ltr />, s: <Ltr />, r: <Ltr /> }}
            />
          </span>
          <StatusBadge sev={sev(trip.reading)}>
            {t(`proposals.measured.reading.${trip.reading}`, { defaultValue: trip.reading })}
          </StatusBadge>
        </span>
      </div>

      {/* The table scrolls inside the card at phone width; the card itself never does. */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[28rem] text-xs" data-dp-measured-lines="">
          <thead className="text-muted-foreground">
            <tr className="border-b border-border">
              <th className="py-1.5 pe-3 text-start font-medium">{t('proposals.col.item')}</th>
              <th className="py-1.5 pe-3 text-end font-medium">{t('proposals.measured.col.received')}</th>
              <th className="py-1.5 pe-3 text-end font-medium">{t('proposals.measured.col.sold')}</th>
              <th className="py-1.5 pe-3 text-end font-medium">{t('proposals.measured.col.share')}</th>
              <th className="py-1.5 text-start font-medium">{t('proposals.measured.col.reading')}</th>
            </tr>
          </thead>
          <tbody>
            {trip.lines.map((l) => (
              <tr key={l.item} className="border-b border-border/50" data-dp-measured-line={l.item}>
                <td className="py-1.5 pe-3">
                  <Ltr>{l.item}</Ltr>
                </td>
                <td className="py-1.5 pe-3 text-end">
                  <Ltr>{num(l.receivedQty)}</Ltr>
                </td>
                <td
                  className="py-1.5 pe-3 text-end"
                  title={soldBeyond(l) ? t('proposals.measured.soldBeyond') : undefined}
                  data-dp-measured-beyond={soldBeyond(l) ? '' : undefined}
                >
                  <Ltr>{num(l.soldQty)}</Ltr>
                </td>
                <td className="py-1.5 pe-3 text-end">
                  <Trans t={t} i18nKey="proposals.measured.percent" values={{ share: percent(l.share) }} components={{ p: <Ltr /> }} />
                </td>
                <td className="py-1.5">
                  <StatusBadge sev={sev(l.reading)}>
                    {t(`proposals.measured.reading.${l.reading}`, { defaultValue: l.reading })}
                  </StatusBadge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {trip.lines.some(soldBeyond) && (
        <p className="text-xs text-muted-foreground">{t('proposals.measured.soldBeyond')}</p>
      )}
    </section>
  )
}
