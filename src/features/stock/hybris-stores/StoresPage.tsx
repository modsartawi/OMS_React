import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Trans, useTranslation } from 'react-i18next'
import { useNavigate, useSearchParams } from 'react-router'
import { AgGridReact } from 'ag-grid-react'
import type { ColDef, RowClassRules } from 'ag-grid-community'
import { PackageCheck, PlugZap, RotateCcw, Search, Unplug, X } from 'lucide-react'
// Side-effect import: registers AG Grid Community modules within this chunk.
import '@/core/ag-grid-setup'
import { OMS_GRID_HEADER_HEIGHT, OMS_GRID_ROW_HEIGHT, omsGridTheme } from '@/core/theme/ag-grid-theme'
import { OMS_GRID_BASE_COL_DEF } from '@/core/theme/grid-base'
import { apiErrorMessage } from '@/core/api'
import { canManageHybrisStock, canViewHybrisStock } from '@/core/hybris-stock/access'
import ModeBanner from '@/core/hybris-stock/ModeBanner'
import { HISTORY_PARAM } from '@/core/hybris-stock/params'
import type { HybrisStockFlagFilter, HybrisStockHealthFilter, HybrisStockPushNowResult, HybrisStockStoreRow, HybrisStockStoresQuery } from '@/core/models/hybris-stock'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import { usePermissions } from '@/core/permissions'
import ScreenGate from '@/core/ui/ScreenGate'
import Select from '@/core/ui/Select'
import { listText } from '@/core/util/list-format'
import { formatFigure as figure } from '@/core/util/number-format'
import { STORES_KEY, storesApi } from './api'
import { storeColumns } from './columns'
import { storeHealth } from './health'
import HistoryDrawer from './HistoryDrawer'
import { BulkStoresDialog, DisableDialog, MarkDialog } from './StoreDialogs'
import { PushMaterialsDialog, PushStoreDialog } from './PushDialogs'
import { pushResult } from './push-now'
import { FLAG_FILTERS, HEALTH_FILTERS, historyFromParams, storesFromParams, storesToParams, withHistory } from './stores-query'

/**
 * Hybris stock stores (ticket 847, BackOffice spec 3447): every store with its Hybris stock flag,
 * search, and for a marked store its sync health — last delta, last full, next full due, last error,
 * an unhealthy store red. Mark / unmark with a reason (manage only), the row patched in place; a
 * history drawer (who, when, why) from a row or from `?history=<code>`. The rail's mode banner sits
 * above it all: off, **shadow** (files Hybris does not import) or live.
 *
 * Behind `canViewHybrisStock` on the ONE Hybris stock probe, the predicate the menu leaf reads; the
 * write actions behind `canManageHybrisStock` on the same answer. Its doors are BackOffice 3453.
 */
export default function StoresPage() {
  const { t } = useTranslation('hybris-stock-stores')
  return (
    <ScreenGate can={canViewHybrisStock} ns="hybris-stock-stores" title={t('title')} subtitle={t('subtitle')}>
      <Stores />
    </ScreenGate>
  )
}

type Row = HybrisStockStoreRow

const DEFAULT_COL_DEF: ColDef<Row> = {
  ...OMS_GRID_BASE_COL_DEF,
  sortable: true,
  resizable: true,
  filter: true,
  suppressHeaderMenuButton: true,
}

const FLAG_KEY: Record<HybrisStockFlagFilter, string> = { any: 'filters.markedAny', marked: 'filters.markedOnly', unmarked: 'filters.unmarkedOnly' }
const HEALTH_KEY: Record<HybrisStockHealthFilter, string> = { any: 'filters.healthAny', ok: 'filters.healthOk', unhealthy: 'filters.healthUnhealthy' }

/** An unhealthy store's row is red and a store whose last push failed amber. */
const ROW_BAD = '[--ag-data-background-color:var(--danger-050)]'
const ROW_WARN = '[--ag-data-background-color:var(--attention-050)]'

function Stores() {
  const { t, i18n } = useTranslation('hybris-stock-stores')
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const query = useMemo(() => storesFromParams(params), [params])
  const [draft, setDraft] = useState(query.q ?? '')
  useEffect(() => setDraft(query.q ?? ''), [query.q])
  // A filter change takes the text box as it reads, and keeps the open drawer.
  const update = (change: Partial<HybrisStockStoresQuery>) => {
    setParams(withHistory(storesToParams({ ...query, q: draft.trim() || null, ...change }), historyFromParams(params)), { replace: true })
  }

  const permissions = usePermissions()
  const canManage = canManageHybrisStock(permissions)

  const stores = useQuery({
    queryKey: [...STORES_KEY, storesToParams(query).toString()],
    queryFn: () => storesApi.list(query),
    retry: false,
  })
  const rows = useMemo(() => stores.data ?? [], [stores.data])
  const markedCount = rows.filter((r) => r.marked).length
  const unhealthyCount = rows.filter((r) => storeHealth(r).reading === 'unhealthy').length

  const [marking, setMarking] = useState<Row | null>(null)
  const [disabling, setDisabling] = useState<Row | null>(null)
  // Push now (850): the store dialog, the materials dialog, and the last push's answer above the grid.
  const [pushing, setPushing] = useState<Row | null>(null)
  const [pushingMaterials, setPushingMaterials] = useState(false)
  // BackOffice 4801: enable (true) or disable (false) a batch of stores; null when closed.
  const [bulk, setBulk] = useState<boolean | null>(null)
  const [pushed, setPushed] = useState<HybrisStockPushNowResult | null>(null)

  // The history drawer lives in the URL, so a link that knows only a store code opens it.
  const historyCode = historyFromParams(params)
  const openHistory = useCallback((code: string | null) => setParams((prev) => withHistory(prev, code), { replace: true }), [setParams])
  const openHistoryRef = useRef(openHistory)
  useEffect(() => {
    openHistoryRef.current = openHistory
  }, [openHistory])
  const historyName = historyCode ? (rows.find((r) => r.storeCode === historyCode)?.storeName ?? '') : ''

  const rowClassRules = useMemo<RowClassRules<Row>>(
    () => ({
      [ROW_BAD]: ({ data }) => !!data && storeHealth(data).highlight === 'bad',
      [ROW_WARN]: ({ data }) => !!data && storeHealth(data).highlight === 'warn',
    }),
    [],
  )

  const columns = useMemo(
    () =>
      storeColumns(t, i18n.language, {
        onMark: canManage ? (row) => setMarking(row) : null,
        onDisable: canManage ? (row) => setDisabling(row) : null,
        onPush: canManage ? (row) => setPushing(row) : null,
        onHistory: (row) => openHistoryRef.current(row.storeCode),
        // The push log owns the pushes and a material's history; a store links into it by code.
        onPushes: (row) => navigate(`/stock/hybris/pushes?${new URLSearchParams({ store: row.storeCode })}`),
        onMaterial: (row) => navigate(`/stock/hybris/pushes?${new URLSearchParams({ store: row.storeCode, [HISTORY_PARAM]: row.storeCode })}`),
      }),
    [t, i18n.language, canManage, navigate],
  )

  return (
    <div className="flex flex-col gap-3">
      <ModeBanner />

      <form
        className="flex flex-wrap items-end gap-2 rounded-lg border border-border/60 bg-card/40 p-3"
        onSubmit={(e) => {
          e.preventDefault()
          const q = draft.trim()
          if ((q || null) === query.q) void stores.refetch()
          else update({})
        }}
        data-stores-filters=""
      >
        <Field label={t('filters.marked')}>
          <Select value={query.flag} onChange={(e) => update({ flag: e.target.value as HybrisStockFlagFilter })} data-filter-flag="">
            {FLAG_FILTERS.map((m) => (
              <option key={m} value={m}>
                {t(FLAG_KEY[m])}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('filters.health')}>
          <Select value={query.health} onChange={(e) => update({ health: e.target.value as HybrisStockHealthFilter })} data-filter-health="">
            {HEALTH_FILTERS.map((h) => (
              <option key={h} value={h}>
                {t(HEALTH_KEY[h])}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('filters.q')} className="min-w-[16rem] flex-1">
          <Input type="search" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={t('filters.qPlaceholder')} data-filter-q="" />
        </Field>
        <Button type="submit" disabled={stores.isFetching} data-stores-search="">
          <Search className="h-3.5 w-3.5" aria-hidden />
          {t('filters.search')}
        </Button>
        <Button
          variant="outlined"
          onClick={() => {
            setDraft('')
            // The filters go; an open history drawer stays.
            setParams(withHistory(new URLSearchParams(), historyCode), { replace: true })
          }}
          data-stores-clear=""
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden />
          {t('filters.clear')}
        </Button>
        {canManage && (
          <>
            <Button className="ms-auto" variant="outlined" onClick={() => setBulk(true)} data-bulk-enable="">
              <PlugZap className="h-3.5 w-3.5" aria-hidden />
              {t('bulk.enable.button')}
            </Button>
            <Button variant="outlined" onClick={() => setBulk(false)} data-bulk-disable="">
              <Unplug className="h-3.5 w-3.5" aria-hidden />
              {t('bulk.disable.button')}
            </Button>
            <Button variant="secondary" onClick={() => setPushingMaterials(true)} data-push-materials="">
              <PackageCheck className="h-3.5 w-3.5" aria-hidden />
              {t('pushMaterials.button')}
            </Button>
          </>
        )}
      </form>

      {pushed && <PushResult push={pushed} onDismiss={() => setPushed(null)} />}

      {stores.isError && <ErrorBanner className="p-2.5" title={t('results.failedTitle')} message={apiErrorMessage(stores.error, t('results.failed'))} />}

      <div className="flex min-w-0 flex-col gap-1">
        <div className="relative h-[calc(100vh-24rem)] min-h-96" data-stores-grid="">
          <AgGridReact<Row>
            theme={omsGridTheme}
            rowData={stores.isError ? [] : rows}
            columnDefs={columns}
            defaultColDef={DEFAULT_COL_DEF}
            getRowId={({ data }) => data.storeCode}
            rowClassRules={rowClassRules}
            rowHeight={OMS_GRID_ROW_HEIGHT}
            headerHeight={OMS_GRID_HEADER_HEIGHT}
            tooltipShowDelay={500}
            animateRows={false}
            suppressColumnVirtualisation
            loading={stores.isFetching && !stores.data}
            noRowsOverlayComponent={NoRows}
            suppressNoRowsOverlay={stores.isError}
          />
        </div>
        {!stores.isError && (
          <div
            className="flex h-7 shrink-0 items-center gap-3 rounded-md border border-border bg-card-2 px-3 text-[11.5px] whitespace-nowrap text-muted-foreground"
            data-status-bar=""
          >
            {stores.isFetching && !stores.data ? (
              <span>{t('results.loading')}</span>
            ) : (
              <>
                <span data-status-count="">
                  <Trans t={t} i18nKey="results.count" count={rows.length} values={{ n: figure(rows.length) }} components={{ n: <Ltr /> }} />
                </span>
                <span data-status-marked="">
                  <Trans t={t} i18nKey="results.marked" count={markedCount} values={{ n: figure(markedCount) }} components={{ n: <Ltr /> }} />
                </span>
                {unhealthyCount > 0 && (
                  <span className="text-danger-800" data-status-unhealthy="">
                    <Trans t={t} i18nKey="results.unhealthy" count={unhealthyCount} values={{ n: figure(unhealthyCount) }} components={{ n: <Ltr /> }} />
                  </span>
                )}
                {!canManage && permissions.settled && !permissions.failed && (
                  <span className="ms-auto" data-view-only="">
                    {t('results.viewOnly')}
                  </span>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {historyCode && <HistoryDrawer key={historyCode} storeCode={historyCode} storeName={historyName} onClose={() => openHistory(null)} />}
      {marking && canManage && <MarkDialog row={marking} onClose={() => setMarking(null)} />}
      {disabling && canManage && <DisableDialog row={disabling} onClose={() => setDisabling(null)} />}
      {bulk !== null && canManage && <BulkStoresDialog enable={bulk} onClose={() => setBulk(null)} />}
      {pushing && canManage && (
        <PushStoreDialog
          row={pushing}
          onClose={() => setPushing(null)}
          onDone={(push) => {
            setPushed(push)
            setPushing(null)
          }}
        />
      )}
      {pushingMaterials && canManage && (
        <PushMaterialsDialog
          onClose={() => setPushingMaterials(false)}
          onDone={(push) => {
            setPushed(push)
            setPushingMaterials(false)
          }}
        />
      )}
    </div>
  )
}

/** A push now's answer: its type and stores, the rows sent, its status and a failed upload's error (850). */
function PushResult({ push, onDismiss }: { push: HybrisStockPushNowResult; onDismiss: () => void }) {
  const { t, i18n } = useTranslation('hybris-stock-stores')
  const line = pushResult(push)
  return (
    <div
      role="status"
      className={'flex items-center gap-3 rounded-md border px-3 py-2 text-xs ' + (line.ok ? 'border-border bg-card-2 text-foreground' : 'border-danger-border bg-danger-050 text-danger-800')}
      data-push-result={push.pushId}
      data-status={push.status}
    >
      <span className="font-semibold">
        <Trans
          t={t}
          i18nKey={push.pushType === 'M' ? 'pushMaterials.resultTitle' : 'pushNow.resultTitle'}
          values={{ push: push.pushId, stores: listText(push.storeCodes, i18n.language) }}
          components={{ push: <Ltr />, stores: <Ltr /> }}
        />
      </span>
      <span data-push-result-line="">
        <Trans t={t} i18nKey={line.key} values={{ rows: line.rows }} components={{ n: <Ltr /> }} />
      </span>
      {push.error && (
        <span data-push-result-error="">
          {t('pushNow.errorLabel')} <bdi>{push.error}</bdi>
        </span>
      )}
      <Button variant="text" className="ms-auto" onClick={onDismiss} aria-label={t('pushNow.dismiss')} data-push-result-dismiss="">
        <X className="h-3.5 w-3.5" aria-hidden />
      </Button>
    </div>
  )
}

/** An empty answer — nothing matches, not a failure. */
function NoRows() {
  const { t } = useTranslation('hybris-stock-stores')
  return <span className="text-sm text-muted-foreground">{t('results.empty')}</span>
}
