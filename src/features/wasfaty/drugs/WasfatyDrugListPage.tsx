import { useCallback, useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { AgGridReact } from 'ag-grid-react'
import type { GridApi, RowSelectionOptions } from 'ag-grid-community'
import { Ban, CheckCheck, FileSpreadsheet, Loader2, RotateCcw } from 'lucide-react'
// Side-effect import: registers the AG Grid Community modules in this lazy chunk.
import '@/core/ag-grid-setup'
import { apiErrorCode, apiErrorMessage } from '@/core/api'
import { isWasfatyDrugListErrorCode, type WasfatyDrugRow } from '@/core/models/wasfaty-drugs'
import { OMS_GRID_HEADER_HEIGHT, OMS_GRID_ROW_HEIGHT, omsGridTheme } from '@/core/theme/ag-grid-theme'
import Button from '@/core/ui/Button'
import Chip from '@/core/ui/Chip'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import { useUrlQuery } from '@/core/ui/use-url-query'
import { fsi } from '@/core/util/bidi'
import { formatFigure } from '@/core/util/number-format'
import { canManageWasfatyDrugs } from '@/core/wasfaty/access'
import { useLookupExport } from '@/core/wasfaty/use-lookup-export'
import { DRUGS_KEY, wasfatyDrugsApi, type DrugAction } from './api'
import { DRUG_DEFAULT_COL_DEF, drugColumnDefs, drugColumns } from './columns'
import {
  drugActions,
  drugListFromParams,
  drugListToParams,
  drugRowId,
  filterDrugs,
  selectedDrug,
  withFreshDrugRows,
  type DrugShow,
} from './drug-list'

const NS = 'wasfaty-drugs'

const SHOWS: readonly DrugShow[] = ['all', 'blocked', 'needReview']
const ACTIONS: readonly { action: DrugAction; icon: typeof Ban }[] = [
  { action: 'block', icon: Ban },
  { action: 'unblock', icon: RotateCcw },
  { action: 'review', icon: CheckCheck },
]
const SELECTION: RowSelectionOptions<WasfatyDrugRow> = { mode: 'singleRow', checkboxes: false, enableClickSelection: true }

/** An action's answer into the cache: the drug's rows replaced by the fresh ones, every other row as it was. */
export function storeFreshDrugRows(client: QueryClient, drugId: number, fresh: readonly WasfatyDrugRow[]): void {
  client.setQueryData<WasfatyDrugRow[]>(DRUGS_KEY, (rows) => withFreshDrugRows(rows ?? [], drugId, fresh))
}

/**
 * **Wasfaty drug list** (oms 1069; BackOffice spec 5005, doors 5014 `GET WasfatyWeb/Drugs` and
 * `POST WasfatyWeb/Drugs/{drugId}/Block|Unblock|Review`): the Wasfaty item master with each drug's blocked and
 * reviewed state, searched and filtered here over the whole list. Select a row: **Block**, **Unblock** and **Review**
 * act on its drug and are enabled only when they apply (WPF's own checks; the door checks again). The shown rows export
 * to Excel. Search, filter and selection live in the address (`?q=&show=&drug=&item=`).
 *
 * The WPF `WasfatyItemMaster` screen's grant (`canManageWasfatyDrugs`). The gate hides; the door refuses.
 */
export default function WasfatyDrugListPage() {
  const { t } = useTranslation(NS)
  return (
    <ScreenGate can={canManageWasfatyDrugs} ns={NS} title={t('title')} subtitle={t('subtitle')}>
      <WasfatyDrugListBody />
    </ScreenGate>
  )
}

function WasfatyDrugListBody() {
  const { t } = useTranslation(NS)
  const client = useQueryClient()
  const { query: address, update, changedFromOutside } = useUrlQuery(drugListFromParams, drugListToParams)
  // The search box is a draft beside the address; a change from outside (Back, a pasted link) resets it (review O3).
  const [search, setSearch] = useState(address.q)
  useEffect(() => {
    if (changedFromOutside()) setSearch(address.q)
  }, [address.q, changedFromOutside])
  const [grid, setGrid] = useState<GridApi<WasfatyDrugRow> | null>(null)

  const drugs = useQuery({ queryKey: DRUGS_KEY, queryFn: wasfatyDrugsApi.list, retry: false })
  const all = useMemo(() => drugs.data ?? [], [drugs.data])
  const rows = useMemo(() => filterDrugs(all, address.q, address.show), [all, address.q, address.show])
  const selected = selectedDrug(all, address)
  const can = drugActions(selected)

  const act = useMutation({
    mutationFn: ({ drugId, action }: { drugId: number; action: DrugAction }) => wasfatyDrugsApi.act(drugId, action),
    onSuccess: (fresh, { drugId }) => storeFreshDrugRows(client, drugId, fresh),
    // A refusal means the list on screen was stale (another user acted): read it again.
    onError: (error) => {
      if (isWasfatyDrugListErrorCode(apiErrorCode(error))) void client.invalidateQueries({ queryKey: DRUGS_KEY })
    },
  })

  // A refusal belongs to the drug it was about: selecting another row clears it (review O4).
  const selectedKey = selected ? drugRowId(selected) : ''
  const resetAct = act.reset
  useEffect(() => {
    resetAct()
  }, [selectedKey, resetAct])

  const columns = useMemo(() => drugColumnDefs(t), [t])
  const exportColumns = useMemo(() => drugColumns(t), [t])
  const exporter = useLookupExport(NS, exportColumns, rows, 'wasfaty-drugs')

  const onSearch = useCallback(
    (next: string) => {
      setSearch(next)
      update((prev) => ({ ...prev, q: next }))
    },
    [update],
  )

  // The address names the selected row; the grid follows it (a pasted link, a refreshed list).
  const syncSelection = useCallback(() => {
    if (!grid || !selected) return
    const node = grid.getRowNode(drugRowId(selected))
    if (node && !node.isSelected()) node.setSelected(true, true)
  }, [grid, selected])

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Input
          type="search"
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          placeholder={t('search.placeholder')}
          aria-label={t('search.label')}
          wrapperClassName="w-80"
          data-testid="drugs-search"
        />
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t('show.label')}>
          {SHOWS.map((show) => (
            <Chip key={show} on={address.show === show} onClick={() => update((prev) => ({ ...prev, show }))} data-show={show}>
              {t(`show.${show}`)}
            </Chip>
          ))}
        </div>
      </div>

      <div
        className="flex flex-wrap items-center gap-3 rounded-lg border border-border/60 bg-card px-3 py-2 text-sm"
        data-selected-drug={selected?.drugId ?? ''}
        data-blocked={selected ? String(selected.blocked) : ''}
        data-need-review={selected ? String(selected.needReview) : ''}
      >
        {selected ? (
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-muted-foreground">{t('selected.drug')}</span>
            <span className="font-mono font-medium">
              <Ltr>{String(selected.drugId)}</Ltr>
            </span>
            <bdi className="font-medium">{selected.tradeName || selected.genericName}</bdi>
            <span className="text-xs text-muted-foreground">
              {t(selected.blocked ? 'selected.blocked' : 'selected.notBlocked')} · {t(selected.needReview ? 'selected.needReview' : 'selected.reviewed')}
            </span>
          </span>
        ) : (
          <span className="text-muted-foreground">{t('selected.none')}</span>
        )}
        <div className="ms-auto flex flex-wrap items-center gap-2">
          {ACTIONS.map(({ action, icon: Icon }) => (
            <Button
              key={action}
              variant={action === 'block' ? 'danger' : 'secondary'}
              disabled={!can[action] || act.isPending || selected === null}
              onClick={() => selected && act.mutate({ drugId: selected.drugId, action })}
              data-action={action}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden />
              {t(`action.${action}`)}
            </Button>
          ))}
        </div>
      </div>
      {act.isError && <DrugActionRefusal error={act.error} />}

      {drugs.status === 'error' ? (
        <ErrorBanner title={t('list.failedTitle')} message={apiErrorMessage(drugs.error, t('list.failedFallback'))} className="p-3" />
      ) : drugs.status === 'pending' ? (
        <p className="flex items-center gap-2 text-xs text-muted-foreground" role="status" data-list-state="reading">
          <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
          {t('list.reading')}
        </p>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-3" data-list-state="read">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span data-testid="drugs-count" data-shown={rows.length}>
              {t('list.count', { count: all.length, shown: fsi(formatFigure(rows.length)), n: fsi(formatFigure(all.length)) })}
            </span>
            <Button variant="secondary" onClick={exporter.onExport} disabled={exporter.disabled} data-testid="drugs-export">
              <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden />
              {exporter.label}
            </Button>
          </div>
          <div className="min-h-[16rem] flex-1" data-testid="drugs-grid">
            <AgGridReact<WasfatyDrugRow>
              theme={omsGridTheme}
              rowData={rows}
              columnDefs={columns}
              defaultColDef={DRUG_DEFAULT_COL_DEF}
              getRowId={(p) => drugRowId(p.data)}
              rowSelection={SELECTION}
              onGridReady={(e) => setGrid(e.api)}
              onFirstDataRendered={syncSelection}
              onRowDataUpdated={syncSelection}
              onSelectionChanged={(e) => {
                const row = e.api.getSelectedRows()[0]
                if (row) update((prev) => ({ ...prev, drug: row.drugId, item: row.itemNumber }))
              }}
              rowHeight={OMS_GRID_ROW_HEIGHT}
              headerHeight={OMS_GRID_HEADER_HEIGHT}
              animateRows={false}
            />
          </div>
        </div>
      )}
    </div>
  )
}

/** An action's refusal, inline: a known `WDL-0000n` in the page's words, anything else in the server's. */
function DrugActionRefusal({ error }: { error: unknown }) {
  const { t } = useTranslation(NS)
  const code = apiErrorCode(error)
  const message = isWasfatyDrugListErrorCode(code) ? t(`refusal.${code}`) : apiErrorMessage(error, t('refusal.fallback'))
  return (
    <div data-refusal={isWasfatyDrugListErrorCode(code) ? code : 'other'}>
      <ErrorBanner title={t('refusal.title')} message={message} className="p-3" />
    </div>
  )
}
