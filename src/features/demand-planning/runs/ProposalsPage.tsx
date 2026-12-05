import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Trans, useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/core/api'
import { canApproveTransfers, canViewTransfers, pairedByKey, transfersAbsent } from '@/core/demand-planning-transfers'
import type { TransferTrip, TransferTripDay, TransferTripLine } from '@/core/models/demand-planning-transfers'
import { usePermissions } from '@/core/permissions'
import { useSession } from '@/core/session'
import Button from '@/core/ui/Button'
import Chip from '@/core/ui/Chip'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import Modal from '@/core/ui/Modal'
import ScreenGate from '@/core/ui/ScreenGate'
import StatusBadge from '@/core/ui/StatusBadge'
import Textarea from '@/core/ui/Textarea'
import type { Severity } from '@/core/ui/severity'
import { fsi } from '@/core/util/bidi'
import { useDebounced } from '@/core/util/use-debounced'
import { expectedOf } from './delivery'
import { daysOfCover } from './transfers'
import MeasuredTab from './MeasuredTab'
import { deadStockOff } from './measured'
import { num } from './DpGrid'
import {
  PROPOSAL_TABS,
  REFUSE_REASON_MAX,
  decidedKey,
  decisionFailure,
  isFollowed,
  lineQuantities,
  lineRefusedByDrs,
  mayDecide,
  openedPatch,
  proposalsTarget,
  refuseReasonError,
  sendOn,
  tabCount,
  tabError,
  tabOfTrip,
  tabTrips,
  tripStatus,
  withTrip,
  type ProposalTab,
  type TripTone,
} from './proposals'
import { TRANSFERS_KEY, transfersApi } from './transfers-api'

const NS = 'demand-planning-runs'
const TRIPS_KEY = [...TRANSFERS_KEY, 'trips'] as const
type Case = 'shortage' | 'deadstock'

const SEVERITY: Record<TripTone, Severity> = { ok: 'ok', warn: 'go', bad: 'bad', off: 'mute', info: 'warn' }

/** `yyyy-MM-dd` of a local wall-clock stamp; '' for none. */
const dayOf = (value: string | null | undefined): string => (value ?? '').slice(0, 10)
/** `yyyy-MM-dd HH:mm` of a local wall-clock stamp; '' for none. */
const timeOf = (value: string | null | undefined): string => (value ?? '').slice(0, 16).replace('T', ' ')

/**
 * Demand planning — transfer proposals (oms 1039, BackOffice spec 4717): the night's trips from a giving store to a
 * receiving store, by case (shortage; dead stock, behind its own switch), approved or refused with a reason, and followed
 * through DRS to the receipt. Routes: BackOffice 4749 (trips), 4752 (`case=`), 4750 (approve, refuse, one trip). The
 * measured tab is BackOffice 4753's (`MeasuredTab`).
 *
 * Behind `DemandPlanningTransfers:01`; Approve and Refuse with `:02`. Every route is absent (404) while the transfers
 * switch is off.
 */
export default function ProposalsPage() {
  const { t } = useTranslation(NS)
  return (
    <ScreenGate
      can={canViewTransfers}
      ns={NS}
      keyPrefix="proposals.access"
      title={t('proposals.title')}
      subtitle={t('proposals.subtitle')}
    >
      <Proposals />
    </ScreenGate>
  )
}

function Proposals() {
  const { t } = useTranslation(NS)
  const [params, setParams] = useSearchParams()
  const target = proposalsTarget(params)
  const permissions = usePermissions()
  const canApprove = canApproveTransfers(permissions)
  const user = useSession((s) => s.userId)
  const queryClient = useQueryClient()
  const [refusing, setRefusing] = useState<TransferTrip | null>(null)

  const set = (patch: Record<string, string>) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v)
      else next.delete(k)
    }
    setParams(next, { replace: true })
  }

  // The trip a link opened (oms 1040): read alone to know its tab and its night when the link named none.
  const opened = useQuery({
    queryKey: [...TRIPS_KEY, 'one', target.trip],
    queryFn: () => transfersApi.trip(target.trip),
    enabled: !!target.trip,
    retry: false,
  })
  // Once read, its tab and night go into the address (review findings 2 and 14): the page lists the trip whatever night it
  // was proposed, and a decision taken on it no longer moves the page to another tab.
  const patched = useRef('')
  useEffect(() => {
    if (!opened.data || patched.current === opened.data.tripId) return
    patched.current = opened.data.tripId
    const patch = openedPatch(opened.data, params)
    if (patch.tab || patch.day) set(patch)
    // Only when a trip is first read: `set` and `params` change with every keystroke.
  }, [opened.data])
  // A link without a day waits for its trip's night rather than reading today's first.
  const awaitingNight = !!target.trip && !params.has('day') && opened.isPending

  // The store and region are typed: the reads wait for the typing to stop (review finding 13).
  const store = useDebounced(target.store.toUpperCase(), 400)
  const region = useDebounced(target.region, 400)
  const filter = { day: target.day, store, region }
  const caseQuery = (c: Case) => ({
    queryKey: [...TRIPS_KEY, c, filter],
    queryFn: () => transfersApi.trips({ ...filter, case: c }),
    enabled: !awaitingNight,
    retry: false,
  })
  const shortage = useQuery(caseQuery('shortage'))
  const deadstock = useQuery(caseQuery('deadstock'))
  // Every trip still on its way, whatever its night (review finding 3): the Approved tab's.
  const openKey = [...TRIPS_KEY, 'open', { store, region }]
  const open = useQuery({
    queryKey: openKey,
    queryFn: () => transfersApi.openTrips({ store, region }),
    retry: false,
  })
  const tabChosen = params.has('tab')
  const tab: ProposalTab = !tabChosen && opened.data ? tabOfTrip(opened.data) : target.tab

  const switchedOff = transfersAbsent(shortage.error)
  const deadOff = deadStockOff(deadstock.data, deadstock.error)
  const shortageTrips = shortage.data?.trips ?? []
  const deadTrips = deadstock.data?.trips ?? []
  const openTrips = open.data?.trips ?? []
  const trips = tabTrips(tab, shortageTrips, deadTrips, openTrips)
  // Approve and Refuse only where the send is on: their routes are absent otherwise (review finding 6).
  const mayApprove = canApprove && sendOn(shortage.data ?? deadstock.data)

  /** Put the trip the server answered in place on the page, then read both cases again. */
  const showTrip = (trip: TransferTrip) => {
    for (const c of ['shortage', 'deadstock'] as const)
      queryClient.setQueryData<TransferTripDay>([...TRIPS_KEY, c, filter], (day) => (day ? withTrip(day, trip) : day))
    queryClient.setQueryData<TransferTripDay>(openKey, (day) => (day ? withTrip(day, trip) : day))
    if (target.trip === trip.tripId)
      queryClient.setQueryData([...TRIPS_KEY, 'one', trip.tripId], trip)
    void queryClient.invalidateQueries({ queryKey: TRIPS_KEY })
  }

  /**
   * A decision the server refused. `decided`: someone else decided the trip first — read it again and show it as it
   * stands; the decision is never sent again (no retry anywhere on this path).
   */
  const onRefused = async (tripId: string, err: unknown) => {
    const why = decisionFailure(err)
    if (why === 'off') {
      toast.error(t('proposals.decide.off'))
      return
    }
    if (why === 'other' || why === 'reason') {
      toast.error(apiErrorMessage(err, t('proposals.decide.failed')))
      return
    }
    if (why !== 'decided') toast.info(t(`proposals.decide.${why}`, { trip: fsi(tripId) }))
    try {
      const trip = await transfersApi.trip(tripId)
      // Decided first by the reader themself (another tab, a stale page) is not "someone else" (review finding 7).
      if (why === 'decided') toast.info(t(`proposals.decide.${decidedKey(trip, user)}`, { trip: fsi(tripId) }))
      showTrip(trip)
    } catch {
      if (why === 'decided') toast.info(t('proposals.decide.decided', { trip: fsi(tripId) }))
      void queryClient.invalidateQueries({ queryKey: TRIPS_KEY })
    }
  }

  const approve = useMutation({
    mutationFn: (tripId: string) => transfersApi.approve(tripId),
    retry: false,
    onSuccess: (trip) => {
      showTrip(trip)
      toast.success(t('proposals.decide.approved', { giver: fsi(trip.giver), receiver: fsi(trip.receiver) }))
    },
    onError: (err, tripId) => void onRefused(tripId, err),
  })
  const refuse = useMutation({
    mutationFn: (v: { tripId: string; reason: string }) => transfersApi.refuse(v.tripId, v.reason),
    retry: false,
    onSuccess: (trip) => {
      showTrip(trip)
      setRefusing(null)
      toast.success(t('proposals.decide.refused'))
    },
    onError: (err, v) => {
      if (decisionFailure(err) !== 'reason') setRefusing(null)
      void onRefused(v.tripId, err)
    },
  })
  const busy = approve.isPending || refuse.isPending

  const error = switchedOff ? null : tabError(tab, { shortage: shortage.error, deadstock: deadstock.error, open: open.error }, deadOff)
  const night = shortage.data ?? deadstock.data

  const label = (key: ProposalTab): string => {
    if (key === 'measured') return t('proposals.tab.measured')
    if (key === 'deadstock' && deadOff) return t('proposals.tab.deadstockOff')
    const list =
      key === 'shortage' ? shortageTrips : key === 'deadstock' ? deadTrips : tabTrips('approved', shortageTrips, deadTrips, openTrips)
    const c = tabCount(list)
    return t(`proposals.tab.${key}`, { lines: fsi(String(c.lines)), trips: fsi(String(c.trips)) })
  }

  if (switchedOff)
    return (
      <p className="text-sm text-muted-foreground" data-dp-proposals-off="">
        {t('proposals.off')}
      </p>
    )

  return (
    <div className="flex flex-col gap-3" data-dp-proposals="">
      <div className="flex flex-wrap items-end gap-3">
        <Field label={t('proposals.day')}>
          <Input
            type="date"
            value={target.day}
            onChange={(e) => set({ day: e.target.value })}
            className="w-fit"
            data-dp-proposals-day=""
          />
        </Field>
        <Field label={t('proposals.store')}>
          <Input
            value={target.store}
            onChange={(e) => set({ store: e.target.value, trip: '' })}
            placeholder={t('proposals.allStores')}
            className="w-32"
            data-dp-proposals-store=""
          />
        </Field>
        <Field label={t('proposals.region')}>
          <Input
            value={target.region}
            onChange={(e) => set({ region: e.target.value, trip: '' })}
            placeholder={t('proposals.allRegions')}
            className="w-36"
            data-dp-proposals-region=""
          />
        </Field>
        {night && (
          <p className="text-xs text-muted-foreground" data-dp-proposals-night="">
            {t('proposals.night', {
              status: t(`proposals.nightStatus.${night.nightStatus || "none"}`, {
                defaultValue: fsi(night.nightStatus),
              }),
            })}
            {night.nightError && (
              <>
                {' · '}
                <bdi>{night.nightError}</bdi>
              </>
            )}
          </p>
        )}
      </div>

      <div className="flex flex-wrap gap-1" role="tablist" aria-label={t('proposals.tabsAria')}>
        {PROPOSAL_TABS.map((key) => (
          <Chip
            key={key}
            variant="tab"
            on={tab === key}
            onClick={() => set({ tab: key })}
            data-dp-proposals-tab={key}
          >
            {label(key)}
          </Chip>
        ))}
      </div>

      {!!error && (
        <ErrorBanner
          className="p-2.5"
          title={t('proposals.failedTitle')}
          message={apiErrorMessage(error, t('proposals.failed'))}
        />
      )}

      <div className="flex flex-wrap items-start gap-4">
        <div className="flex min-w-0 flex-[3_1_34rem] flex-col gap-4">
          {tab === 'measured' ? (
            <MeasuredTab store={filter.store} />
          ) : tab === 'deadstock' && deadOff ? (
            <p className="text-sm text-muted-foreground" data-dp-proposals-dead-off="">
              {t('proposals.deadstockOff')}
            </p>
          ) : error ? null : shortage.isPending || (tab !== 'shortage' && deadstock.isPending) || (tab === 'approved' && open.isPending) ? (
            <p className="text-sm text-muted-foreground">{t('proposals.loading')}</p>
          ) : trips.length === 0 ? (
            <p className="text-sm text-muted-foreground" data-dp-proposals-empty="">
              {t(`proposals.empty.${tab}`)}
            </p>
          ) : (
            trips.map((trip) => (
              <TripCard
                key={trip.tripId}
                trip={trip}
                opened={trip.tripId === target.trip}
                decide={mayDecide(trip, mayApprove)}
                busy={busy}
                onApprove={() => approve.mutate(trip.tripId)}
                onRefuse={() => setRefusing(trip)}
              />
            ))
          )}
        </div>
        <Aside />
      </div>

      <RefuseDialog
        trip={refusing}
        busy={refuse.isPending}
        onClose={() => !refuse.isPending && setRefusing(null)}
        onRefuse={(reason) => refusing && refuse.mutate({ tripId: refusing.tripId, reason })
        }
      />
    </div>
  )
}

function TripCard({ trip, opened, decide, busy, onApprove, onRefuse }: {
  trip: TransferTrip
  opened: boolean
  decide: boolean
  busy: boolean
  onApprove: () => void
  onRefuse: () => void
}) {
  const { t } = useTranslation(NS)
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    if (opened) ref.current?.scrollIntoView({ block: 'start' })
  }, [opened])
  const status = tripStatus(trip)
  const followed = isFollowed(trip)
  const paired = pairedByKey(trip.pairedBy)
  return (
    <section
      ref={ref}
      className={`flex min-w-0 flex-col gap-2.5 rounded-lg border bg-card p-4 ${opened ? "border-primary" : "border-border/60"}`}
      data-dp-trip={trip.tripId}
      data-dp-trip-state={trip.state}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h3 className="text-sm font-semibold">
            <Trans
              t={t}
              i18nKey="proposals.card.title"
              values={{ giver: trip.giver, receiver: trip.receiver }}
              components={{ g: <Ltr />, r: <Ltr /> }}
            />
          </h3>
          <p className="text-xs text-muted-foreground">
            <Trans
              t={t}
              i18nKey="proposals.card.cities"
              values={{ from: trip.giverCity, to: trip.receiverCity }}
              components={{ g: <bdi />, r: <bdi /> }}
            />
            {paired && (
              <>
                {' · '}
                {t(`proposals.card.${paired}`)}
              </>
            )}
            {' · '}
            <Trans
              t={t}
              i18nKey="proposals.card.figures"
              values={{ items: String(trip.rows), value: num(trip.value, 2), cost: num(trip.tripCost, 2), rank: String(trip.rank) }}
              components={{ n: <Ltr />, v: <Ltr />, c: <Ltr />, k: <Ltr /> }}
            />
          </p>
        </div>
        {decide ? (
          <div className="flex flex-wrap gap-2" data-dp-trip-actions="">
            <Button onClick={onApprove} disabled={busy} data-dp-trip-approve="">
              {t('proposals.card.approve')}
            </Button>
            <Button variant="outlined" onClick={onRefuse} disabled={busy} data-dp-trip-refuse="">
              {t('proposals.card.refuse')}
            </Button>
          </div>
        ) : (
          <span data-dp-trip-status={status.state}>
            <StatusBadge sev={SEVERITY[status.tone]}>
              {t(`proposals.state.${status.state}`)}
            </StatusBadge>
          </span>
        )}
      </div>

      {trip.isBelowMinimum && (
        <p className="text-xs text-muted-foreground" data-dp-trip-below="">
          <Trans
            t={t}
            i18nKey="proposals.card.below"
            values={{ min: num(trip.minValue, 2) }}
            components={{ v: <Ltr /> }}
          />
        </p>
      )}
      {trip.hasCostMissing && (
        <p className="text-xs text-muted-foreground">{t('proposals.card.costMissing')}</p>
      )}
      {status.reason && (
        <p className="text-xs" data-dp-trip-reason="">
          {t(`proposals.reason.${status.state}`, { defaultValue: '' })}{' '}
          <bdi>{status.reason}</bdi>
        </p>
      )}
      {trip.decidedBy && (
        <p className="text-xs text-muted-foreground" data-dp-trip-decided="">
          <Trans
            t={t}
            i18nKey={trip.state === 'refused' ? 'proposals.card.refusedBy' : 'proposals.card.approvedBy'}
            values={{ who: trip.decidedBy, at: timeOf(trip.decidedAt) }}
            components={{ w: <bdi />, a: <Ltr /> }}
          />
          {trip.sentAt && (
            <>
              {' · '}
              <Trans
                t={t}
                i18nKey="proposals.card.sent"
                values={{ at: timeOf(trip.sentAt), draft: String(trip.draftId ?? '') }}
                components={{ a: <Ltr />, d: <Ltr /> }}
              />
            </>
          )}
          {trip.sapDocument && (
            <>
              {' · '}
              <Trans t={t} i18nKey="proposals.card.sap" values={{ doc: trip.sapDocument }} components={{ d: <Ltr /> }} />
            </>
          )}
          {trip.receiptDocument && (
            <>
              {' · '}
              <Trans t={t} i18nKey="proposals.card.receipt" values={{ doc: trip.receiptDocument }} components={{ d: <Ltr /> }} />
            </>
          )}
        </p>
      )}
      {trip.pollError && status.state !== 'unanswered' && (
        <p className="text-xs text-muted-foreground" data-dp-trip-poll="">
          {t('proposals.card.pollError')} <bdi>{trip.pollError}</bdi>
        </p>
      )}

      {/* The table scrolls inside the card at phone width; the card itself never does. */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[40rem] text-xs" data-dp-trip-lines="">
          <thead className="text-muted-foreground">
            <tr className="border-b border-border">
              <th className="py-1.5 pe-3 text-start font-medium">{t('proposals.col.item')}</th>
              <th className="py-1.5 pe-3 text-end font-medium">
                <Trans t={t} i18nKey="proposals.col.needs" values={{ store: trip.receiver }} components={{ s: <Ltr /> }} />
              </th>
              <th className="py-1.5 pe-3 text-start font-medium">{t('proposals.col.warehouse')}</th>
              <th className="py-1.5 pe-3 text-end font-medium">
                <Trans t={t} i18nKey="proposals.col.holds" values={{ store: trip.giver }} components={{ s: <Ltr /> }} />
              </th>
              <th className="py-1.5 pe-3 text-end font-medium">
                <Trans t={t} i18nKey="proposals.col.keeps" values={{ store: trip.giver }} components={{ s: <Ltr /> }} />
              </th>
              <th className="py-1.5 pe-3 text-end font-medium">{t('proposals.col.move')}</th>
              {followed && (
                <>
                  <th className="py-1.5 pe-3 text-end font-medium">{t('proposals.col.confirmed')}</th>
                  <th className="py-1.5 pe-3 text-end font-medium">{t('proposals.col.issued')}</th>
                  <th className="py-1.5 text-end font-medium">{t('proposals.col.received')}</th>
                </>
              )}
            </tr>
          </thead>
          <tbody>
            {trip.lines.map((l) => (
              <LineRow key={l.proposalId} line={l} state={trip.state} followed={followed} />
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function LineRow({ line, state, followed }: {
  line: TransferTripLine
  state: string
  followed: boolean
}) {
  const { t } = useTranslation(NS)
  const e = expectedOf({ expectedStatus: line.expectedStatus, expectedOn: line.expectedOn ?? '', expectedDocument: '', expectedLine: '' })
  const cover = daysOfCover(line.giverStock, line.giverAverage)
  const q = lineQuantities(state, line)
  const shown = (n: number | null) => (n === null ? '' : num(n))
  // DRS refused the line and the trip went without it: struck out, the trip's reason names it.
  const refused = lineRefusedByDrs(line)
  return (
    <tr
      className={`border-b border-border/50 align-top ${refused ? 'text-muted-foreground line-through' : ''}`}
      data-dp-trip-line={line.item}
      data-dp-line-refused={refused ? '' : undefined}
      title={refused ? t('proposals.col.refusedByDrs') : undefined}
    >
      <td className="py-1.5 pe-3">
        <Ltr>{line.item}</Ltr> <bdi>{line.itemName}</bdi>
      </td>
      <td className="py-1.5 pe-3 text-end">
        <Ltr>{num(line.needQty)}</Ltr>
      </td>
      <td className="py-1.5 pe-3">
        {e.kind === 'on' ? (
          <Trans t={t} i18nKey="delivery.expected.on" values={{ date: e.date }} components={{ d: <Ltr /> }} />
        ) : e.kind ? (
          t(e.kind === 'none' ? 'delivery.expected.none' : 'delivery.expected.notCovered')
        ) : null}
        {line.runOutOn && (
          <div className="text-muted-foreground">
            <Trans t={t} i18nKey="proposals.col.runsOut" values={{ date: dayOf(line.runOutOn) }} components={{ d: <Ltr /> }} />
          </div>
        )}
      </td>
      <td className="py-1.5 pe-3 text-end">
        <Ltr>{num(line.giverStock)}</Ltr>{' '}
        <span className="text-muted-foreground">
          {cover === null ? (
            t('proposals.col.sellsNone')
          ) : (
            <Trans t={t} i18nKey="proposals.col.days" values={{ days: String(cover) }} components={{ d: <Ltr /> }} />
          )}
        </span>
      </td>
      <td className="py-1.5 pe-3 text-end">
        <Ltr>{num(line.giverKeeps)}</Ltr>
      </td>
      <td className="py-1.5 pe-3 text-end font-semibold" data-dp-line-proposed="">
        <Ltr>{num(q.proposed)}</Ltr>
      </td>
      {followed && (
        <>
          <td
            className={`py-1.5 pe-3 text-end ${q.lowered ? "font-semibold text-warning-800" : ""}`}
            data-dp-line-confirmed=""
            data-dp-line-lowered={q.lowered ? '' : undefined}
            title={q.lowered ? t('proposals.col.lowered') : undefined}
          >
            <Ltr>{shown(q.confirmed)}</Ltr>
          </td>
          <td className="py-1.5 pe-3 text-end">
            <Ltr>{shown(q.issued)}</Ltr>
          </td>
          <td className="py-1.5 text-end">
            <Ltr>{shown(q.received)}</Ltr>
          </td>
        </>
      )}
    </tr>
  )
}

/** Beside the list: what happens on approval, and the rules the night applies. */
function Aside() {
  const { t } = useTranslation(NS)
  const steps = ['one', 'two', 'three', 'four'] as const
  const rules = ['keeps', 'cover', 'pairs', 'minimum', 'excluded', 'deadstock'] as const
  return (
    <aside className="flex min-w-0 flex-[1_1_16rem] flex-col gap-4" data-dp-proposals-aside="">
      <section className="flex flex-col gap-2 rounded-lg border border-border/60 bg-card p-4">
        <h3 className="text-sm font-semibold">{t('proposals.onApproval.title')}</h3>
        <ol className="flex list-decimal flex-col gap-1.5 ps-4 text-xs">
          {steps.map((s) => (
            <li key={s}>{t(`proposals.onApproval.${s}`)}</li>
          ))}
        </ol>
      </section>
      <section className="flex flex-col gap-2 rounded-lg border border-border/60 bg-card p-4">
        <h3 className="text-sm font-semibold">{t('proposals.rules.title')}</h3>
        <ul className="flex flex-col gap-1.5 text-xs">
          {rules.map((r) => (
            <li key={r}>{t(`proposals.rules.${r}`)}</li>
          ))}
        </ul>
      </section>
    </aside>
  )
}

function RefuseDialog({ trip, busy, onClose, onRefuse }: {
  trip: TransferTrip | null
  busy: boolean
  onClose: () => void
  onRefuse: (reason: string) => void
}) {
  const { t } = useTranslation(NS)
  const [reason, setReason] = useState('')
  const [tried, setTried] = useState(false)
  const problem = refuseReasonError(reason)
  return (
    <Modal
      open={!!trip}
      onClose={onClose}
      onShow={() => {
        setReason('')
        setTried(false)
      }}
      dismissable={!busy}
      title={t('proposals.refuse.title', { giver: fsi(trip?.giver ?? ''), receiver: fsi(trip?.receiver ?? '') })}
      footer={
        <>
          <Button variant="outlined" onClick={onClose} disabled={busy}>
            {t('proposals.refuse.cancel')}
          </Button>
          <Button
            onClick={() => {
              setTried(true)
              if (!problem) onRefuse(reason)
            }}
            disabled={busy}
            data-dp-refuse-confirm=""
          >
            {t('proposals.refuse.confirm')}
          </Button>
        </>
      }
    >
      <Field
        label={t('proposals.refuse.reason')}
        hint={t('proposals.refuse.hint', { max: fsi(String(REFUSE_REASON_MAX)) })}
        error={tried && problem ? t(`proposals.refuse.${problem}`, { max: fsi(String(REFUSE_REASON_MAX)) }) : undefined}
      >
        <Textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={3}
          maxLength={REFUSE_REASON_MAX + 50}
          className="w-full"
          data-dp-refuse-reason=""
        />
      </Field>
    </Modal>
  )
}
