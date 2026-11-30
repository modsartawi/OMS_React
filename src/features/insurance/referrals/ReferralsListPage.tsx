import { useEffect, useMemo, useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Loader2, X } from 'lucide-react'

import { apiErrorMessage } from '@/core/api'
import ExportSplitButton from '@/core/inquiry-export/ExportSplitButton'
import type { ExportMonthSource } from '@/core/inquiry-export/export-month'
import { notify } from '@/core/services/notify'
import { REFERRAL_STATUSES, type ReferralListRow } from '@/core/models/insurance-referral-support'
import Button from '@/core/ui/Button'
import Chip from '@/core/ui/Chip'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import GridPager from '@/core/ui/GridPager'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import { clampToLastPageWhenCurrentPageEmpties, showsPager } from '@/core/ui/pager'
import ScreenGate from '@/core/ui/ScreenGate'
import Select from '@/core/ui/Select'
import { TD, TH } from '@/core/ui/sheet-table'
import StatusBadge from '@/core/ui/StatusBadge'
import { useUrlQuery } from '@/core/ui/use-url-query'
import { formatRange, fsi } from '@/core/util/bidi'
import { formatDay } from '@/core/util/date-format'
import { formatFigure } from '@/core/util/number-format'
import { textSheet, writeWorkbook, xlsxFileName } from '@/core/util/grid-xlsx'
import { useDebounced } from '@/core/util/use-debounced'
import { canViewReferrals } from './access'
import { listKey, referralsApi } from './api'
import { sentenceIn } from './acts'
import { changeFilter, filtersFromParams, filtersToParams, fromMax, listQuery, MAX_RANGE_DAYS, NO_FILTERS, PAGE_SIZE, periodProblem, selectTile, tiles, type ListFilters } from './filter'
import { REFERRAL_EXPORT_COLUMNS, REFERRALS_QUICK_FILE, referralsExportMonth, referralsQuickRows } from './export-month'
import { referralCasePath } from './paths'
import { ageText, counted, hqStateSev, hqStateText, reasonSev, reasonText, statusSev, statusText } from './words'

/**
 * **Tawuniya referrals** (ticket 4567; BackOffice spec 4563, door 4565 `GET InsuranceReferralSupport/List`): the insurance
 * team's list of hand-overs to Tawuniya — an episode on an invoice — opening on the ones that need attention: an
 * unanswered PENDING, a hand-over held on an invoice that never completed, a PENDING the read-back could not judge, or a
 * failed CANCEL. Reason tiles with the server's counts, filters and a search, all in the URL; paged.
 *
 * The invoice column is HQ's last known state: the list never calls a store (a case reads each store live). The View
 * grant (`canViewReferrals`). The gate hides; the door refuses.
 */
export default function ReferralsListPage() {
  const { t } = useTranslation('insurance-referrals')
  return (
    <ScreenGate can={canViewReferrals} ns="insurance-referrals" title={t('title')} subtitle={t('subtitle')}>
      <ListBody />
    </ScreenGate>
  )
}

function ListBody() {
  const { t, i18n } = useTranslation('insurance-referrals')
  const lang = i18n.language?.startsWith('ar') ? 'ar' : 'en'
  const { query: filters, update, changedFromOutside } = useUrlQuery(filtersFromParams, filtersToParams)

  // The search and the store are typed into drafts and reach the address once typing stops; Back or a pasted link moves
  // the drafts to the address's.
  const [searchDraft, setSearchDraft] = useState(filters.q)
  const [storeDraft, setStoreDraft] = useState(filters.store)
  const searchTyped = useDebounced(searchDraft.trim(), 300)
  const storeTyped = useDebounced(storeDraft.trim().toUpperCase(), 300)
  useEffect(() => {
    update((f) => (f.q === searchTyped ? f : changeFilter(f, { q: searchTyped })))
    // Only the settled draft drives this; `update` composes against the latest query written.
  }, [searchTyped])
  useEffect(() => {
    update((f) => (f.store === storeTyped ? f : changeFilter(f, { store: storeTyped })))
  }, [storeTyped])
  useEffect(() => {
    if (!changedFromOutside()) return
    setSearchDraft(filters.q)
    setStoreDraft(filters.store)
  }, [filters.q, filters.store, changedFromOutside])

  const set = (change: Partial<Omit<ListFilters, 'page'>>) => update((f) => changeFilter(f, change))
  const clear = () => {
    setSearchDraft('')
    setStoreDraft('')
    update(() => NO_FILTERS)
  }
  const filtered = filtersToParams({ ...filters, page: 1 }).toString() !== ''

  const problem = periodProblem(filters)
  const query = listQuery(filters)
  const list = useQuery({
    queryKey: listKey(query),
    queryFn: () => referralsApi.list(query),
    enabled: problem === null,
    placeholderData: keepPreviousData,
    retry: false,
  })
  const page = list.data

  // An emptied page past the first falls back to the last page (only on the answer for THIS page).
  const rowCount = page?.rows.length ?? 0
  const total = page?.total ?? 0
  const settled = list.isSuccess && !list.isPlaceholderData
  useEffect(() => {
    if (!settled) return
    const last = clampToLastPageWhenCurrentPageEmpties({ page: filters.page, rowCount, totalMatches: total, pageSize: PAGE_SIZE })
    if (last !== filters.page) update((f) => ({ ...f, page: last }))
  }, [settled, filters.page, rowCount, total])

  // ---- Export (BackOffice ticket 4605, spec 4314's rail) ----
  // Export month… sends the APPLIED filters (the address's), the table's columns with the header text shown, and the
  // applied range (an open end filled as the list's door fills it). Quick export writes the rows on screen (this page).
  const month = useMemo<ExportMonthSource>(() => referralsExportMonth(filters, (id) => t(`col.${id}`)), [filters, t])
  async function quickExport() {
    try {
      const sheet = textSheet(t('export.sheet'), REFERRAL_EXPORT_COLUMNS.map((id) => t(`col.${id}`)), referralsQuickRows(t, page?.rows ?? []))
      await writeWorkbook([sheet], xlsxFileName(REFERRALS_QUICK_FILE))
    } catch {
      notify.error(t('export.failed'), t('export.failedDetail'))
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div role="group" aria-label={t('tile.label')} className="flex flex-wrap gap-2" data-testid="referrals-tiles">
        {tiles(page?.counts, filters).map((tile) => (
          <Chip
            key={tile.id}
            on={tile.on}
            onClick={() => update((f) => selectTile(f, tile.id))}
            className="h-auto flex-col items-start gap-0 px-3 py-1.5"
            data-testid="referrals-tile"
            data-tile={tile.id}
          >
            <span className="text-lg font-semibold tabular-nums">
              <Ltr>{page ? formatFigure(tile.count) : ''}</Ltr>
            </span>
            <span className="text-xs">{t(`tile.${tile.id}`)}</span>
          </Chip>
        ))}
      </div>

      <div role="group" aria-label={t('filters.label')} className="flex flex-wrap items-end gap-2 rounded-lg border border-border/60 bg-card p-3" data-testid="referrals-filters">
        <Field label={t('filters.search')} hint={t('filters.searchHint')} className="w-72">
          <Input value={searchDraft} onChange={(e) => setSearchDraft(e.target.value)} dir="ltr" type="search" data-testid="referrals-search" />
        </Field>
        <Field label={t('filters.from')} className="w-40">
          <Input type="date" value={filters.from} max={fromMax(filters)} onChange={(e) => set({ from: e.target.value })} dir="ltr" data-testid="referrals-from" />
        </Field>
        <Field
          label={t('filters.to')}
          error={problem === 'reversed' ? t('filters.reversed') : problem === 'tooLong' ? t('filters.tooLong', { days: fsi(MAX_RANGE_DAYS) }) : undefined}
          className="w-40"
        >
          <Input type="date" value={filters.to} min={filters.from || undefined} onChange={(e) => set({ to: e.target.value })} dir="ltr" data-testid="referrals-to" />
        </Field>
        <Field label={t('filters.store')} className="w-28">
          <Input value={storeDraft} onChange={(e) => setStoreDraft(e.target.value)} dir="ltr" data-testid="referrals-store" />
        </Field>
        <Field label={t('filters.status')} className="w-36">
          <Select value={filters.status} onChange={(e) => set({ status: e.target.value as ListFilters['status'] })} data-testid="referrals-status">
            <option value="">{t('filters.any')}</option>
            {REFERRAL_STATUSES.map((s) => (
              <option key={s} value={s}>
                {t(`status.${s}`)}
              </option>
            ))}
          </Select>
        </Field>
        {filtered && (
          <Button variant="text" onClick={clear} data-testid="referrals-clear">
            <X className="h-3.5 w-3.5" aria-hidden />
            {t('filters.clear')}
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 text-xs text-muted-foreground" data-testid="referrals-caption">
          {page && problem === null && <span data-testid="referrals-count">{t('list.count', counted(page.total))}</span>}
          {page && problem === null && page.from && page.to && !filters.q && (
            <span>{t('list.range', { range: fsi(formatRange(formatDay(page.from), formatDay(page.to))) })}</span>
          )}
          {list.isFetching && (
            <span className="flex items-center gap-1" role="status">
              <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
              {t('list.reading')}
            </span>
          )}
        </div>
        <ExportSplitButton
          screen="TawuniyaReferrals"
          quick={{ label: t('export.button'), onExport: () => void quickExport(), disabled: !page || page.rows.length === 0 || problem !== null || list.isError || list.isFetching }}
          month={month}
        />
      </div>

      {problem !== null ? null : list.isError ? (
        <ErrorBanner title={t('list.failed')} message={sentenceIn(apiErrorMessage(list.error, t('list.failed')), lang)} className="p-3" />
      ) : page && page.rows.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground" data-testid="referrals-empty">
          {filters.view === 'attention' && !filters.reason ? t('list.emptyAttention') : t('list.empty')}
        </p>
      ) : page ? (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-border/60 bg-card">
          <div className="min-h-0 flex-1 overflow-auto">
            <table className="w-full text-sm" data-testid="referrals-table">
              <thead className="sticky top-0 bg-card text-xs text-muted-foreground">
                <tr>
                  <th className={TH}>{t('col.episode')}</th>
                  <th className={TH}>{t('col.member')}</th>
                  <th className={TH}>{t('col.store')}</th>
                  <th className={TH}>{t('col.invoice')}</th>
                  <th className={TH}>{t('col.invoiceState')}</th>
                  <th className={TH}>{t('col.status')}</th>
                  <th className={TH}>{t('col.medications')}</th>
                  <th className={TH}>{t('col.age')}</th>
                  <th className={TH}>{t('col.why')}</th>
                </tr>
              </thead>
              <tbody>
                {page.rows.map((row) => (
                  <HandOverRow key={`${row.episodeNumber}|${row.storeCode}|${row.trxNumber}`} row={row} />
                ))}
              </tbody>
            </table>
          </div>
          {showsPager(page.total, PAGE_SIZE) && (
            <GridPager page={filters.page} pageSize={PAGE_SIZE} totalMatches={page.total} busy={list.isFetching} onPage={(next) => update((f) => ({ ...f, page: next }))} />
          )}
        </div>
      ) : null}

      <p className="rounded-md border border-dashed border-border px-3 py-2 text-xs text-muted-foreground" data-testid="referrals-note">
        {t('list.note')}
      </p>
    </div>
  )
}


function HandOverRow({ row }: { row: ReferralListRow }) {
  const { t } = useTranslation('insurance-referrals')
  return (
    <tr className="border-t border-border/60" data-testid="referrals-row" data-episode={row.episodeNumber} data-status={row.status}>
      <td className={TD}>
        <Link
          to={referralCasePath(row.episodeNumber)}
          title={t('list.openCase', { episode: fsi(row.episodeNumber) })}
          className="font-medium text-primary underline-offset-2 hover:underline"
          data-testid="referrals-row-episode"
        >
          <Ltr>{row.episodeNumber}</Ltr>
        </Link>
      </td>
      <td className={TD}>
        <Ltr>{row.memberId}</Ltr>
      </td>
      <td className={TD}>
        <Ltr>{row.storeCode}</Ltr>
      </td>
      <td className={TD}>{row.trxNumber && <Ltr>{row.trxNumber}</Ltr>}</td>
      <td className={TD}>
        <StatusBadge sev={hqStateSev(row.hqInvoiceState)}>{hqStateText(t, row.hqInvoiceState)}</StatusBadge>
      </td>
      <td className={TD}>
        <StatusBadge sev={statusSev(row.status)}>{statusText(t, row.status)}</StatusBadge>
      </td>
      <td className={TD}>
        <span className="flex flex-wrap gap-x-2">
          {row.medications.map((m) => (
            <span key={m.serviceId} title={t('list.medicationTitle', { service: fsi(m.serviceId) })}>
              {t('list.medication', { item: fsi(m.itemNumber || m.serviceId), qty: fsi(formatFigure(m.dispensed + m.pending)) })}
            </span>
          ))}
        </span>
      </td>
      <td className={TD}>{ageText(t, row.ageMinutes)}</td>
      <td className={TD}>
        <span className="flex flex-wrap gap-1">
          {row.reasons.map((r) => (
            <StatusBadge key={r} sev={reasonSev(r)}>
              {reasonText(t, r)}
            </StatusBadge>
          ))}
        </span>
      </td>
    </tr>
  )
}
