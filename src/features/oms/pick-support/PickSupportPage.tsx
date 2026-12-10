import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Loader2, Search } from 'lucide-react'
import {
  PICK_SUPPORT_KEY_KINDS,
  type PickSupportApprovalDocument,
  type PickSupportResolvedDelivery,
  type PickSupportResolvedHost,
  type PickSupportSerialHold,
} from '@/core/models/pick-support'
import { donorHost, hostLabelIn } from '@/core/oms/donor-host'
import { canOpenPickSupport, canRepairPickSupport, canSeePickSupportSerial } from '@/core/oms/access'
import { usePermissions } from '@/core/permissions'
import { pickSupportApi, pickSupportDiagnosisQuery, pickSupportKeys } from '@/core/pick-support/api'
import { Code, EnAr, PickSupportFailureBanner, Section, Serial, SerialsRestrictedNote, Stamp, TD, TH, Val } from '@/core/pick-support/bits'
import DeliveryDiagnosis from '@/core/pick-support/DeliveryDiagnosis'
import RepairMenu from '@/core/pick-support/RepairMenu'
import { holdView, type HoldView } from '@/core/pick-support/diagnosis'
import Button from '@/core/ui/Button'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import StatusBadge from '@/core/ui/StatusBadge'
import type { Severity } from '@/core/ui/severity'
import { useUrlQuery } from '@/core/ui/use-url-query'
import { formatPair, fsi } from '@/core/util/bidi'
import { askKey, censusQuery, openDelivery, openDocument as openDocumentQuery, pageFromParams, pageToParams, type CensusFilter, type PageQuery, type PickSupportTab } from './census-view'
import { CASE_TABS, caseDocuments, caseSerials, type CaseTab } from './case-view'
import { AttemptsTab, HoldsTab, SerialLifeTab } from './CaseHistory'
import { openable, resolveView } from './resolve-view'
import type { ConflictsFilter } from './conflicts-view'
import type { DayFilter } from './store-day-view'
import SerialConflictsTab from './SerialConflictsTab'
import StoreDayTab from './StoreDayTab'
import StuckNowTab from './StuckNowTab'
import Input from '@/core/ui/Input'
import Chip from '@/core/ui/Chip'
import Field from '@/core/ui/Field'

/**
 * **Pick support** (ticket 496, BackOffice brief 2691; spec 2685, ADR 0085) — HQ support types any
 * number a store sent and reads what is wrong with the delivery, in the server's words.
 *
 * Behind `canOpenPickSupport` on the ONE shared OMS probe, the predicate the menu leaf reads. The
 * doors stay the boundary: a session without the grant that reaches one gets a bare 403.
 *
 * Tabs: Search (the default; its case strip — Diagnosis, Serial, Attempts, Holds — is oms 1077), Stuck now (ticket
 * 498, the census), Store day (oms 1078) and Serial conflicts (oms 1080, every serial-conflict waiver).
 */
export default function PickSupportPage() {
  const { t } = useTranslation('pick-support')
  return (
    <ScreenGate can={canOpenPickSupport} ns="pick-support" title={t('title')} subtitle={t('subtitle')}>
      <PickSupportTabs />
    </ScreenGate>
  )
}

/**
 * The same number asked again: its lookup and every diagnosis drawn under it are read again (the
 * delivery may have changed since). The census is not the search's: its own Refresh re-reads it.
 */
function reask(queryClient: QueryClient, key: string) {
  void queryClient.invalidateQueries({ queryKey: pickSupportKeys.resolve(key) })
  void queryClient.invalidateQueries({ queryKey: pickSupportKeys.deliveries })
}

type UrlState = ReturnType<typeof useUrlQuery<PageQuery>>

/**
 * The tab strip and its panel. The whole page's state is ONE URL reading (`pageFromParams`), so a
 * write from one tab keeps the other's. The census is read here, not in its tab, so the badge is
 * fetched when the page opens: afresh every visit (`gcTime: 0` — nothing is kept between visits),
 * and again on Refresh.
 */
function PickSupportTabs() {
  const { t } = useTranslation('pick-support')
  const url = useUrlQuery(pageFromParams, pageToParams)
  const { query, update } = url
  const params = censusQuery(query)
  const census = useQuery({
    queryKey: pickSupportKeys.census(params),
    queryFn: () => pickSupportApi.stuckNow(params),
    retry: false,
    gcTime: 0,
  })
  // The server's `total` (distinct deliveries), as sent — never a count of the rows.
  const total = census.data && !census.isError ? census.data.total : null

  const select = (tab: PickSupportTab) => update((q) => ({ ...q, tab }))
  // The tabs pattern: one Tab stop, the arrows move between tabs, wrapping. The arrow that points
  // "forward" follows the reading direction, so under RTL ArrowLeft is the next tab.
  const tabRefs = useRef<Partial<Record<PickSupportTab, HTMLButtonElement | null>>>({})
  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>, tab: PickSupportTab) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    const rtl = getComputedStyle(e.currentTarget).direction === 'rtl'
    const step = (e.key === 'ArrowRight') !== rtl ? 1 : -1
    const order = tabs.map((x) => x.id)
    const next = order[(order.indexOf(tab) + step + order.length) % order.length]
    select(next)
    tabRefs.current[next]?.focus()
  }
  const filter = useCallback((change: Partial<CensusFilter>) => update((q) => ({ ...q, ...change })), [update])
  // A census row opens its delivery on Search, as a new `?key=`: the shared panel and its fix dialog, as they are.
  // The key Search already holds is asked again, as the Search box would: the case is read as it is now, on Diagnosis.
  const queryClient = useQueryClient()
  const openRow = useCallback(
    (deliveryNo: string) => {
      if (deliveryNo === query.key) reask(queryClient, deliveryNo)
      update((q) => openDelivery(q, deliveryNo))
    },
    [update, query.key, queryClient],
  )
  const dayFilter = useCallback((change: Partial<DayFilter>) => update((q) => ({ ...q, ...change })), [update])
  const conflictsFilter = useCallback((change: Partial<ConflictsFilter>) => update((q) => ({ ...q, ...change })), [update])
  // A store-day row opens its document on Search: Resolve finds its delivery or approval pick, and the document is
  // already the case's subject for Attempts and Holds.
  const openDocument = useCallback(
    (documentNo: string) => {
      if (documentNo === query.key) reask(queryClient, documentNo)
      update((q) => openDocumentQuery(q, documentNo))
    },
    [update, query.key, queryClient],
  )

  const tabs: { id: PickSupportTab; label: string }[] = [
    { id: 'search', label: t('tabs.search') },
    { id: 'stuck', label: t('tabs.stuck') },
    { id: 'day', label: t('tabs.day') },
    { id: 'conflicts', label: t('tabs.conflicts') },
  ]
  return (
    <div className="flex flex-col gap-3">
      <div role="tablist" aria-label={t('tabs.label')} className="flex gap-1 border-b border-border pb-2">
        {tabs.map((tab) => (
          <Chip
            key={tab.id}
            variant="tab"
            on={query.tab === tab.id}
            id={`pick-support-tab-${tab.id}`}
            aria-controls="pick-support-panel"
            tabIndex={query.tab === tab.id ? 0 : -1}
            ref={(el) => {
              tabRefs.current[tab.id] = el
            }}
            onKeyDown={(e) => onTabKey(e, tab.id)}
            className="gap-1.5"
            onClick={() => select(tab.id)}
            data-ps-tab={tab.id}
          >
            {tab.label}
            {tab.id === 'stuck' && total !== null && (
              <span
                className="rounded-full bg-muted px-1.5 py-px text-[0.6875rem] font-semibold text-foreground"
                data-ps-census-total={total}
              >
                <span aria-hidden="true">
                  <Ltr>{total}</Ltr>
                </span>
                <span className="sr-only">{t('tabs.stuckTotal', { total: fsi(String(total)) })}</span>
              </span>
            )}
          </Chip>
        ))}
      </div>
      <div role="tabpanel" id="pick-support-panel" aria-labelledby={`pick-support-tab-${query.tab}`}>
        {query.tab === 'stuck' ? (
          <StuckNowTab filter={query} census={census} onFilter={filter} onOpen={openRow} onOpenDocument={openDocument} />
        ) : query.tab === 'day' ? (
          <StoreDayTab filter={query} onFilter={dayFilter} onOpen={openDocument} />
        ) : query.tab === 'conflicts' ? (
          <SerialConflictsTab filter={query} onFilter={conflictsFilter} onOpen={openDocument} />
        ) : (
          <SearchTab url={url} />
        )}
      </div>
    </div>
  )
}

/**
 * Search: one input, Enter calls Resolve. The key lives in the URL (`?key=`), so a link to a case
 * can be shared and survives a reload; a row opened under a list or a hold is `?delivery=`.
 */
function SearchTab({ url }: { url: UrlState }) {
  const { t } = useTranslation('pick-support')
  const { query, update, changedFromOutside } = url
  const [draft, setDraft] = useState(query.key)
  const queryClient = useQueryClient()
  // Advisory (ticket 540): words the hint and the holds note only. False while pending or failed.
  const permissions = usePermissions()
  const seesSerials = canSeePickSupportSerial(permissions)
  // Spec 5019 (oms 1074): the repair menu, on the approval picks and the diagnosis's documents.
  const repairs = canRepairPickSupport(permissions)

  // A key arriving from outside (a pasted link, Back) replaces what is typed; an echo of our own
  // write keeps it.
  useEffect(() => {
    if (changedFromOutside()) setDraft(query.key)
  }, [query.key, changedFromOutside])

  const resolve = useQuery({
    queryKey: pickSupportKeys.resolve(query.key),
    queryFn: () => pickSupportApi.resolve(query.key),
    enabled: query.key !== '',
    retry: false,
  })

  function submit() {
    const key = draft.trim()
    if (!key) return
    // The same number again still asks again.
    // A number looked up shows its answer: the case strip goes back to Diagnosis.
    // A new number starts a new case: the old one's document, GTIN and serial go with it.
    if (key === query.key) {
      reask(queryClient, key)
      if (query.case !== 'diagnosis') update((q) => askKey(q, key))
    } else update((q) => askKey(q, key))
  }

  const open = (deliveryNo: string) => update((q) => ({ ...q, delivery: deliveryNo }))
  // A failed re-ask shows its failure alone, never above the previous answer as if it were current.
  const view = resolve.data && !resolve.isError ? resolveView(resolve.data) : null
  // `?delivery=` opens a row only when it is one this key resolved to: a stale or edited link
  // does not draw an unrelated delivery under the list.
  const openedNo = view && openable(view).includes(query.delivery) ? query.delivery : ''
  // The delivery whose diagnosis the case shows: the one the key went straight to, or the row opened under a list.
  const caseDelivery = view?.kind === 'diagnosis' ? view.deliveryNo : openedNo
  // The same read DeliveryDiagnosis makes (one cache entry): its documents and units feed the case's other tabs.
  const diagnosis = useQuery({ ...pickSupportDiagnosisQuery(caseDelivery), enabled: caseDelivery !== '' })
  const answer = resolve.data && !resolve.isError ? resolve.data : undefined
  const diagnosed = diagnosis.data && !diagnosis.isError ? diagnosis.data : undefined
  const docs = caseDocuments(answer, diagnosed)
  const serials = caseSerials(answer, diagnosed)
  const selectCase = (tab: CaseTab) => update((q) => ({ ...q, case: tab }))
  const askDoc = (doc: string) => update((q) => ({ ...q, doc }))
  const openApproval = (doc: string, tab: CaseTab) => update((q) => ({ ...q, case: tab, doc }))

  return (
    <div className="flex flex-col gap-3">
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
        data-ps-search=""
      >
        <Field label={t('search.label')} className="flex-1">
          <Input
            type="text"
            className="w-full max-w-xl"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={t(seesSerials ? 'search.placeholder' : 'search.placeholderNoSerial')}
            title={t(seesSerials ? 'search.placeholder' : 'search.placeholderNoSerial')}
            autoFocus
            data-ps-key=""
          />
        </Field>
        <Button type="submit" disabled={draft.trim() === '' || resolve.isFetching} data-ps-find="">
          <Search className="h-3.5 w-3.5" aria-hidden />
          {t('search.submit')}
        </Button>
      </form>
      <p className="-mt-2 text-xs text-muted-foreground" data-ps-key-hint="">
        {t('search.hint')}
      </p>

      <div role="tablist" aria-label={t('case.label')} className="flex flex-wrap gap-1" data-ps-case-tabs="">
        {CASE_TABS.map((tab) => (
          <Chip key={tab} variant="tab" on={query.case === tab} onClick={() => selectCase(tab)} data-ps-case-tab={tab}>
            {t(`case.${tab}`)}
          </Chip>
        ))}
      </div>

      {query.case === 'serial' && (
        <SerialLifeTab
          gtin={query.gtin}
          serial={query.serial}
          candidates={serials}
          serialsRestricted={!seesSerials}
          onAsk={(gtin, serial) => update((q) => ({ ...q, gtin, serial }))}
        />
      )}
      {query.case === 'attempts' && <AttemptsTab doc={query.doc} candidates={docs} onAsk={askDoc} />}
      {query.case === 'holds' && <HoldsTab doc={query.doc} candidates={docs} serialsRestricted={!seesSerials} onAsk={askDoc} />}
      {query.case === 'diagnosis' && (
        <DiagnosisCase>
          {query.key === '' && <p className="text-sm text-muted-foreground">{t('case.noKey')}</p>}
          {query.key !== '' && resolve.isPending && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              {t('search.looking')}
            </div>
          )}
          {resolve.isError && <PickSupportFailureBanner error={resolve.error} title={t('search.failedTitle')} fallback={t('search.failed')} />}

          {view?.kind === 'noMatch' && (
            <div className="flex flex-col gap-2 rounded-lg border border-border/60 bg-card p-3" data-ps-no-match="">
              <p className="text-sm font-semibold">{t('noMatch.title')}</p>
              <EnAr en={view.messageEn} ar={view.messageAr} name="noMatch" />
            </div>
          )}
          {view?.kind === 'diagnosis' && <DeliveryDiagnosis key={view.deliveryNo} deliveryNo={view.deliveryNo} repairs />}
          {view?.kind === 'holds' && (
            <>
              <HoldsTable holds={view.holds} opened={openedNo} onOpen={open} serialsRestricted={!seesSerials} />
              {view.deliveries.length > 0 && <DeliveryList deliveries={view.deliveries} opened={openedNo} onOpen={open} />}
              {view.hosts.length > 0 && <HostList hosts={view.hosts} opened={openedNo} onOpen={open} />}
              {(view.approvals ?? []).length > 0 && <ApprovalList approvals={view.approvals ?? []} onOpen={openApproval} repairs={repairs} />}
            </>
          )}
          {view?.kind === 'list' && (
            <>
              {/* An answer naming only hosts (spec 3242) shows no empty delivery list above them. */}
              {/* Nor (oms 1078) above an answer naming only approval picks: they have no delivery. */}
              {(view.deliveries.length > 0 || (view.hosts.length === 0 && (view.approvals ?? []).length === 0)) && (
                <DeliveryList deliveries={view.deliveries} opened={openedNo} onOpen={open} />
              )}
              {view.hosts.length > 0 && <HostList hosts={view.hosts} opened={openedNo} onOpen={open} />}
              {(view.approvals ?? []).length > 0 && <ApprovalList approvals={view.approvals ?? []} onOpen={openApproval} repairs={repairs} />}
            </>
          )}
          {openedNo !== '' && <DeliveryDiagnosis key={openedNo} deliveryNo={openedNo} repairs />}
        </DiagnosisCase>
      )}
    </div>
  )
}

/** The Diagnosis tab's body: the lookup's answer, as before the case strip. */
function DiagnosisCase({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-3">{children}</div>
}

/** A `matchedBy` code as a small chip: the kind of number, in the UI's words; an unlisted kind as its code. */
function KeyKindChip({ kind }: { kind: string }) {
  const { t } = useTranslation('pick-support')
  const known = (PICK_SUPPORT_KEY_KINDS as readonly string[]).includes(kind)
  return (
    <span className="rounded-full border border-border/60 px-2 py-0.5 text-[0.6875rem] font-medium" data-ps-matched-by={kind}>
      {known ? t(`keyKind.${kind}`) : <Ltr>{kind}</Ltr>}
    </span>
  )
}

/** Several deliveries (an order, a serial held twice): each row opens that delivery's diagnosis. */
function DeliveryList({
  deliveries,
  opened,
  onOpen,
}: {
  deliveries: PickSupportResolvedDelivery[]
  opened: string
  onOpen: (deliveryNo: string) => void
}) {
  const { t } = useTranslation('pick-support')
  // The mobile column only when the server sent one (a PATIENT or MOBILE match).
  const withMobile = deliveries.some((d) => (d.customerMobile ?? '').trim() !== '')
  return (
    <Section name="list" title={t('list.title')}>
      {deliveries.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('list.empty')}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="text-sm">
            <thead>
              <tr>
                <th className={TH}>{t('list.delivery')}</th>
                <th className={TH}>{t('list.order')}</th>
                <th className={TH}>{t('list.currentStore')}</th>
                <th className={TH}>{t('list.closeStatus')}</th>
                <th className={TH}>{t('list.matchedBy')}</th>
                {withMobile && <th className={TH}>{t('list.mobile')}</th>}
                <th className={TH}>{t('list.stuck')}</th>
                <th className={TH} />
              </tr>
            </thead>
            <tbody>
              {deliveries.map((d) => {
                const isOpen = d.deliveryNo === opened
                const shapes = d.shapes ?? []
                return (
                  <tr
                    key={d.deliveryNo}
                    className={'border-t border-border/40' + (isOpen ? ' bg-accent' : '')}
                    data-ps-row={d.deliveryNo}
                    data-ps-stuck={shapes.length > 0 ? '' : undefined}
                  >
                    <td className={TD}>
                      <Val value={d.deliveryNo} />
                    </td>
                    <td className={TD}>
                      <Val value={d.orderNo} />
                    </td>
                    <td className={TD}>
                      <Val value={d.currentStore} />
                    </td>
                    <td className={TD}>
                      <Val value={d.closeStatus} />
                    </td>
                    <td className={TD}>
                      <span className="flex flex-wrap gap-1">
                        {(d.matchedBy ?? []).map((k) => (
                          <KeyKindChip key={k} kind={k} />
                        ))}
                      </span>
                    </td>
                    {withMobile && (
                      <td className={TD} data-ps-mobile="">
                        {/* Masked by the server (oms 1078): shown as sent, never rebuilt. */}
                        <Val value={d.customerMobile} />
                      </td>
                    )}
                    <td className={TD}>
                      {shapes.length > 0 ? (
                        <span className="flex flex-wrap items-center gap-1">
                          <StatusBadge sev="warn">{t('list.stuck')}</StatusBadge>
                          {shapes.map((s) => (
                            <Code key={s}>{s}</Code>
                          ))}
                        </span>
                      ) : (
                        <Val value="" />
                      )}
                    </td>
                    <td className={TD}>
                      {isOpen ? (
                        <span className="text-xs text-muted-foreground">{t('list.opened')}</span>
                      ) : (
                        <Button variant="outlined" onClick={() => onOpen(d.deliveryNo)} data-ps-open={d.deliveryNo}>
                          {t('list.open')}
                        </Button>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </Section>
  )
}

/**
 * The donor hosts a number names that are not deliveries (spec 3242, ticket 672): each in the server's words, with
 * its key, where it is picked now, what the number matched it as, and its stuck shapes. A row opens its diagnosis by
 * its key, under the list, as a delivery row does.
 */
function HostList({
  hosts,
  opened,
  onOpen,
}: {
  hosts: PickSupportResolvedHost[]
  opened: string
  onOpen: (key: string) => void
}) {
  const { t, i18n } = useTranslation('pick-support')
  return (
    <Section name="hosts" title={t('hosts.title')}>
      <div className="overflow-x-auto">
        <table className="text-sm">
          <thead>
            <tr>
              <th className={TH}>{t('hosts.host')}</th>
              <th className={TH}>{t('hosts.key')}</th>
              <th className={TH}>{t('list.currentStore')}</th>
              <th className={TH}>{t('list.matchedBy')}</th>
              <th className={TH}>{t('list.stuck')}</th>
              <th className={TH} />
            </tr>
          </thead>
          <tbody>
            {hosts.map((h) => {
              const host = donorHost(h.hostSourceType, h.hostKey, h.hostLabel, h.hostLabelAr)
              const isOpen = host.key === opened
              const shapes = h.shapes ?? []
              return (
                <tr
                  key={`${host.sourceType}-${host.key}`}
                  className={'border-t border-border/40' + (isOpen ? ' bg-accent' : '')}
                  data-ps-host-row={host.key}
                  data-ps-host-type={host.sourceType}
                  data-ps-stuck={shapes.length > 0 ? '' : undefined}
                >
                  <td className={TD}>
                    <bdi>{hostLabelIn(host, i18n.language)}</bdi>
                  </td>
                  <td className={TD}>
                    <Val value={host.key} />
                  </td>
                  <td className={TD}>
                    <Val value={h.currentStore} />
                  </td>
                  <td className={TD}>
                    <span className="flex flex-wrap gap-1">
                      {(h.matchedBy ?? []).map((k) => (
                        <KeyKindChip key={k} kind={k} />
                      ))}
                    </span>
                  </td>
                  <td className={TD}>
                    {shapes.length > 0 ? (
                      <span className="flex flex-wrap items-center gap-1">
                        <StatusBadge sev="warn">{t('list.stuck')}</StatusBadge>
                        {shapes.map((s) => (
                          <Code key={s}>{s}</Code>
                        ))}
                      </span>
                    ) : (
                      <Val value="" />
                    )}
                  </td>
                  <td className={TD}>
                    {isOpen ? (
                      <span className="text-xs text-muted-foreground">{t('list.opened')}</span>
                    ) : (
                      host.key !== '' && (
                        <Button variant="outlined" onClick={() => onOpen(host.key)} data-ps-open={host.key}>
                          {t('list.open')}
                        </Button>
                      )
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </Section>
  )
}

const HOLD_SEV: Record<HoldView, Severity> = { neutral: 'mute', stuck: 'warn', escalate: 'bad' }

/**
 * A serial's holds: one row per picking document and GTIN holding a unit, each with the server's
 * explanation (EN beside AR). STUCK links to its delivery's diagnosis; UNKNOWN — or a hold the
 * client does not know — reads as escalate. The serial is the one serial cell (ticket 540): only a
 * granted caller gets holds today, but a withheld one would read Restricted, as a unit does.
 */
function HoldsTable({
  holds,
  opened,
  onOpen,
  serialsRestricted,
}: {
  holds: PickSupportSerialHold[]
  opened: string
  onOpen: (deliveryNo: string) => void
  serialsRestricted: boolean
}) {
  const { t } = useTranslation('pick-support')
  return (
    <Section name="holds" title={t('holds.title')}>
      {serialsRestricted && <SerialsRestrictedNote />}
      <div className="overflow-x-auto">
        <table className="text-sm">
          <thead>
            <tr>
              <th className={TH}>{t('holds.serial')}</th>
              <th className={TH}>{t('holds.gtin')}</th>
              <th className={TH}>{t('holds.document')}</th>
              <th className={TH}>{t('holds.source')}</th>
              <th className={TH}>{t('holds.store')}</th>
              <th className={TH}>{t('holds.documentState')}</th>
              <th className={TH}>{t('holds.consumedByTrx')}</th>
              <th className={TH}>{t('holds.delivery')}</th>
              <th className={TH}>{t('holds.hold')}</th>
              <th className={TH}>{t('holds.explanation')}</th>
            </tr>
          </thead>
          <tbody>
            {holds.map((h, i) => {
              const view = holdView(h.hold)
              const deliveryNo = (h.deliveryNo ?? '').trim()
              return (
                <tr key={`${h.documentNo}-${h.gtin}-${i}`} className="border-t border-border/40" data-ps-hold={h.hold} data-ps-hold-view={view}>
                  <td className={TD} data-ps-serial="">
                    <Serial unit={h} />
                  </td>
                  <td className={TD}>
                    <Val value={h.gtin} />
                  </td>
                  <td className={TD}>
                    <Val value={h.documentNo} />
                  </td>
                  <td className={TD}>
                    {/* `type · key`, one pair isolated once. */}
                    <Val value={formatPair(h.sourceType, h.sourceKey)} />
                  </td>
                  <td className={TD}>
                    <Val value={h.storeCode} />
                  </td>
                  <td className={TD}>
                    <Code>{h.documentState}</Code>
                  </td>
                  <td className={TD}>
                    <Val value={h.consumedByTrx} />
                  </td>
                  <td className={TD}>
                    <span className="flex flex-col items-start gap-1">
                      <Val value={deliveryNo} />
                      {view === 'stuck' && deliveryNo !== '' && deliveryNo !== opened && (
                        <Button variant="outlined" onClick={() => onOpen(deliveryNo)} data-ps-hold-open={deliveryNo}>
                          {t('holds.open')}
                        </Button>
                      )}
                    </span>
                  </td>
                  <td className={TD}>
                    <span className="flex flex-col items-start gap-1">
                      <StatusBadge sev={HOLD_SEV[view]}>
                        <Ltr>{h.hold || t('dash')}</Ltr>
                      </StatusBadge>
                      {view === 'escalate' && <span className="text-xs font-medium text-danger-800">{t('verdict.escalate')}</span>}
                      {(h.shapes ?? []).map((s) => (
                        <Code key={s}>{s}</Code>
                      ))}
                    </span>
                  </td>
                  <td className={`${TD} min-w-80`}>
                    <EnAr en={h.explanationEn} ar={h.explanationAr} name="hold" />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </Section>
  )
}

/**
 * The approval picks a number names (BackOffice 2806; found by approval, receipt, patient or mobile since 5026, oms
 * 1078). They have no delivery, so there is no diagnosis to open: each row opens its till attempts or hold ledger in
 * the case strip (oms 1077). The explanation is the server's. With `repairs` (`canRepairPickSupport`, oms 1074) each row
 * carries its Repair menu: un-void a delivered pick for invoice, swap a unit's serial, and the repairs to come.
 */
function ApprovalList({
  approvals,
  onOpen,
  repairs,
}: {
  approvals: PickSupportApprovalDocument[]
  onOpen: (documentNo: string, tab: CaseTab) => void
  repairs: boolean
}) {
  const { t } = useTranslation('pick-support')
  const withMobile = approvals.some((a) => (a.customerMobile ?? '').trim() !== '')
  return (
    <Section name="approvals" title={t('approvals.title')}>
      <div className="overflow-x-auto">
        <table className="text-sm">
          <thead>
            <tr>
              <th className={TH}>{t('approvals.document')}</th>
              <th className={TH}>{t('approvals.source')}</th>
              <th className={TH}>{t('approvals.store')}</th>
              <th className={TH}>{t('approvals.state')}</th>
              <th className={TH}>{t('approvals.voidReason')}</th>
              <th className={TH}>{t('approvals.consumedByTrx')}</th>
              <th className={TH}>{t('approvals.lastAct')}</th>
              <th className={TH}>{t('list.matchedBy')}</th>
              {withMobile && <th className={TH}>{t('list.mobile')}</th>}
              <th className={TH}>{t('approvals.explanation')}</th>
              <th className={TH} />
            </tr>
          </thead>
          <tbody>
            {approvals.map((a) => (
              <tr key={a.documentNo} className="border-t border-border/40" data-ps-approval={a.documentNo}>
                <td className={TD}>
                  <Val value={a.documentNo} />
                </td>
                <td className={TD}>
                  <Val value={formatPair(a.sourceType, a.sourceKey)} />
                </td>
                <td className={TD}>
                  <Val value={a.storeCode} />
                </td>
                <td className={TD}>
                  <Code>{a.state}</Code>
                </td>
                <td className={TD}>
                  <Code>{a.voidReason}</Code>
                </td>
                <td className={TD}>
                  <Val value={a.consumedByTrx} />
                </td>
                <td className={TD}>
                  <Stamp value={a.lastActAt} />
                </td>
                <td className={TD}>
                  <span className="flex flex-wrap gap-1">
                    {(a.matchedBy ?? []).map((k) => (
                      <KeyKindChip key={k} kind={k} />
                    ))}
                  </span>
                </td>
                {withMobile && (
                  <td className={TD} data-ps-mobile="">
                    <Val value={a.customerMobile} />
                  </td>
                )}
                <td className={`${TD} min-w-80`}>
                  <EnAr en={a.explanationEn} ar={a.explanationAr} name="approval" />
                </td>
                <td className={TD}>
                  <span className="flex flex-col items-start gap-1">
                    <Button variant="outlined" onClick={() => onOpen(a.documentNo, 'attempts')} data-ps-approval-attempts={a.documentNo}>
                      {t('approvals.attempts')}
                    </Button>
                    <Button variant="outlined" onClick={() => onOpen(a.documentNo, 'holds')} data-ps-approval-holds={a.documentNo}>
                      {t('approvals.holds')}
                    </Button>
                    {repairs && <RepairMenu target={approvalTarget(a)} />}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  )
}

/** An approval pick as the repair menu reads it. */
function approvalTarget(a: PickSupportApprovalDocument) {
  return {
    documentNo: a.documentNo,
    sourceType: a.sourceType,
    sourceKey: a.sourceKey,
    storeCode: a.storeCode,
    state: a.state,
    voidReason: a.voidReason ?? '',
    units: (a.units ?? []).map((u) => ({
      lineNumber: u.lineNumber,
      pickIndex: u.pickIndex,
      gtin: u.gtin,
      serialNumber: u.serialNumber,
      serialWithheld: u.serialWithheld,
      serialWaived: u.serialWaived,
    })),
  }
}
