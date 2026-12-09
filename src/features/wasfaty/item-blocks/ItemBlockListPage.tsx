import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { AgGridReact } from 'ag-grid-react'
import { FileSpreadsheet, Loader2, Search, X } from 'lucide-react'
// Side-effect import: registers the AG Grid Community modules in this lazy chunk.
import '@/core/ag-grid-setup'
import { apiErrorMessage } from '@/core/api'
import type { ItemBlockRow } from '@/core/models/wasfaty-item-blocks'
import { OMS_GRID_HEADER_HEIGHT, OMS_GRID_ROW_HEIGHT, omsGridTheme } from '@/core/theme/ag-grid-theme'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import ScreenGate from '@/core/ui/ScreenGate'
import { useUrlQuery } from '@/core/ui/use-url-query'
import { fsi } from '@/core/util/bidi'
import { formatFigure } from '@/core/util/number-format'
import { canViewItemBlocks } from '@/core/wasfaty/access'
import { useLookupExport } from '@/core/wasfaty/use-lookup-export'
import { itemBlocksApi, itemBlocksKey } from './api'
import { ITEM_BLOCK_DEFAULT_COL_DEF, itemBlockColumnDefs, itemBlockColumns } from './columns'
import { filterFromParams, filterToParams, type ItemBlockFilter } from './filter'

const NS = 'wasfaty-item-blocks'

/**
 * **Item block list** (oms 1067; BackOffice spec 5005, door 5012 `GET WasfatyWeb/ItemBlocks`): every store × item block
 * with who blocked it and when, filtered by store and item (exact, as the door matches), exported to Excel. The filter
 * lives in the address (`?store=&item=`); no filter lists every block.
 *
 * The WPF `WasfatyItemBlockInquiry` screen's grant (`canViewItemBlocks`). The gate hides; the door refuses.
 */
export default function ItemBlockListPage() {
  const { t } = useTranslation(NS)
  return (
    <ScreenGate can={canViewItemBlocks} ns={NS} title={t('title')} subtitle={t('subtitle')}>
      <ItemBlockListBody />
    </ScreenGate>
  )
}

const NO_ROWS: ItemBlockRow[] = []

function ItemBlockListBody() {
  const { t } = useTranslation(NS)
  const { query: filter, update } = useUrlQuery(filterFromParams, filterToParams)

  const blocks = useQuery({
    queryKey: itemBlocksKey(filter),
    queryFn: () => itemBlocksApi.list(filter),
    retry: false,
  })
  const rows = blocks.data ?? NO_ROWS
  const columns = useMemo(() => itemBlockColumnDefs(t), [t])
  const exporter = useLookupExport(NS, itemBlockColumns(), rows, 'wasfaty-item-blocks')

  const onSearch = (next: ItemBlockFilter) => {
    // The same filter leaves the address as it is, so nothing would refetch: ask the door again.
    if (next.store === filter.store && next.item === filter.item) void blocks.refetch()
    else update(() => next)
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <FilterBar filter={filter} onSearch={onSearch} busy={blocks.isFetching} />
      {blocks.status === 'error' ? (
        <ErrorBanner title={t('list.failedTitle')} message={apiErrorMessage(blocks.error, t('list.failedFallback'))} className="p-3" />
      ) : blocks.status === 'pending' ? (
        <p className="flex items-center gap-2 text-xs text-muted-foreground" role="status">
          <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
          {t('list.reading')}
        </p>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span data-testid="item-blocks-count" data-count={rows.length}>
              {rows.length === 0 ? t('list.none') : t('list.count', { count: rows.length, n: fsi(formatFigure(rows.length)) })}
            </span>
            <Button variant="secondary" onClick={exporter.onExport} disabled={exporter.disabled} data-testid="item-blocks-export">
              <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden />
              {exporter.label}
            </Button>
          </div>
          <div className="min-h-[16rem] flex-1" data-testid="item-blocks-grid">
            <AgGridReact<ItemBlockRow>
              theme={omsGridTheme}
              rowData={rows}
              columnDefs={columns}
              defaultColDef={ITEM_BLOCK_DEFAULT_COL_DEF}
              getRowId={(p) => `${p.data.storeCode}\t${p.data.itemNumber}`}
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

function FilterBar({ filter, onSearch, busy }: { filter: ItemBlockFilter; onSearch: (next: ItemBlockFilter) => void; busy: boolean }) {
  const { t } = useTranslation(NS)
  const [store, setStore] = useState(filter.store)
  const [item, setItem] = useState(filter.item)
  // A change from outside (Back, a pasted link) shows in the boxes.
  useEffect(() => setStore(filter.store), [filter.store])
  useEffect(() => setItem(filter.item), [filter.item])

  function submit(e: FormEvent) {
    e.preventDefault()
    onSearch({ store: store.trim().toUpperCase(), item: item.trim().toUpperCase() })
  }

  return (
    <form
      role="search"
      aria-label={t('filter.label')}
      onSubmit={submit}
      className="flex flex-wrap items-end gap-2 rounded-lg border border-border/60 bg-card p-3"
      data-testid="item-blocks-filter"
    >
      <Field label={t('filter.store')} className="w-48">
        <Input value={store} onChange={(e) => setStore(e.target.value)} dir="ltr" type="search" data-testid="item-blocks-store" />
      </Field>
      <Field label={t('filter.item')} className="w-48">
        <Input value={item} onChange={(e) => setItem(e.target.value)} dir="ltr" type="search" data-testid="item-blocks-item" />
      </Field>
      <Button type="submit" variant="primary" disabled={busy} data-testid="item-blocks-search">
        <Search className="h-3.5 w-3.5" aria-hidden />
        {t('filter.submit')}
      </Button>
      {(filter.store !== '' || filter.item !== '') && (
        <Button variant="ghost" onClick={() => onSearch({ store: '', item: '' })} disabled={busy} data-testid="item-blocks-reset">
          <X className="h-3.5 w-3.5" aria-hidden />
          {t('filter.reset')}
        </Button>
      )}
      <p className="basis-full text-xs text-muted-foreground">{t('filter.hint')}</p>
    </form>
  )
}
