import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { AgGridReact } from 'ag-grid-react'
import type { ColDef, ICellRendererParams } from 'ag-grid-community'
import { ChevronDown, ChevronRight } from 'lucide-react'
// Side-effect import: registers the AG Grid Community modules in this lazy chunk.
import '@/core/ag-grid-setup'
import { OMS_GRID_BASE_COL_DEF } from '@/core/theme/grid-base'
import { OMS_GRID_HEADER_HEIGHT, omsGridTheme } from '@/core/theme/ag-grid-theme'
import Ltr from '@/core/ui/Ltr'
import StatusBadge from '@/core/ui/StatusBadge'
import type { ConsoleAnswer, ConsoleLine } from './wire'
import { formatAmount } from './words'
import { AddsUp, ConditionTable } from './ConditionTable'
import { Card, Empty, Facts, Mono } from './parts'

const ROW_HEIGHT = 46

const LINES_DEFAULT_COL_DEF: ColDef<ConsoleLine> = {
  ...OMS_GRID_BASE_COL_DEF,
  sortable: false,
  filter: false,
  resizable: true,
  suppressMovable: true,
  cellDataType: false,
  // A two-word header (Unit ex VAT) wraps rather than clipping on the narrow centre column.
  wrapHeaderText: true,
  autoHeaderHeight: true,
}

/**
 * Column minimums sum to 530 px: the centre column's width at a 1280 window with the shell rail expanded and layout B's
 * two side columns beside it, so no sideways scroll (the material sits under the description, not in its own column).
 *
 * The Lines tab (ticket 1013; the prototype's `LinesTab`): every line in a grid with no sideways scroll, and a clicked line
 * expands under it into how it was priced — its conditions, with the check that they explain its money. 1014 adds the
 * line's picks, returns and insurance split as further cards in `LineDetail`.
 */
export default function LinesTab({ c }: { c: ConsoleAnswer }) {
  const { t } = useTranslation('pos-transactions')
  const [open, setOpen] = useState<number | null>(c.lines[0]?.lineNumber ?? null)
  const currency = c.header.currency
  const columns = useMemo(() => buildLineColumns(t, currency), [t, currency])
  const line = c.lines.find((l) => l.lineNumber === open)
  if (c.lines.length === 0) return <Empty>{t('conditions.none')}</Empty>
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="min-w-0" data-testid="pos-trx-lines">
        <AgGridReact<ConsoleLine>
          theme={omsGridTheme}
          rowData={c.lines}
          columnDefs={columns}
          context={{ open }}
          defaultColDef={LINES_DEFAULT_COL_DEF}
          getRowId={(p) => String(p.data.lineNumber)}
          domLayout="autoHeight"
          rowHeight={ROW_HEIGHT}
          headerHeight={OMS_GRID_HEADER_HEIGHT}
          suppressHorizontalScroll
          animateRows={false}
          onRowClicked={(e) => e.data && setOpen(open === e.data.lineNumber ? null : e.data.lineNumber)}
          rowClass="cursor-pointer"
          getRowClass={(p) => (p.data?.isVoided ? 'line-through opacity-60' : p.data?.lineNumber === open ? 'bg-primary-050' : '')}
        />
      </div>
      {line ? <LineDetail line={line} currency={currency} /> : <Empty>{t('lines.pick')}</Empty>}
    </div>
  )
}

function buildLineColumns(t: TFunction, currency: string): ColDef<ConsoleLine>[] {
  type P = ICellRendererParams<ConsoleLine>
  const end = { cellClass: 'text-end tabular-nums', headerClass: 'ag-right-aligned-header' }
  const money = (id: string, read: (l: ConsoleLine) => number, minWidth: number, neg = false): ColDef<ConsoleLine> => ({
    colId: id,
    headerName: t(`lines.${id}`),
    headerTooltip: t(`lines.${id}`),
    minWidth,
    flex: 0.7,
    valueGetter: (p) => (p.data ? read(p.data) : 0),
    valueFormatter: (p) => (neg ? ((p.value as number) ? '-' + formatAmount(p.value as number, currency) : '') : formatAmount(p.value as number, currency)),
    ...end,
  })
  return [
    {
      colId: 'number',
      headerName: t('lines.number'),
      minWidth: 48,
      maxWidth: 60,
      cellRenderer: (p: P) =>
        p.data ? (
          <span className="flex items-center gap-1">
            {p.context?.open === p.data.lineNumber ? <ChevronDown className="h-3.5 w-3.5" aria-hidden /> : <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden />}
            <Ltr>{p.data.lineNumber}</Ltr>
          </span>
        ) : null,
    },
    {
      colId: 'description',
      headerName: t('lines.description'),
      minWidth: 130,
      flex: 2.4,
      cellRenderer: (p: P) =>
        p.data ? (
          <div className="flex min-w-0 flex-col leading-tight">
            <span className="truncate" title={p.data.description}>
              <bdi>{p.data.description}</bdi>
            </span>
            <span className="truncate text-xs text-muted-foreground">
              <Mono className="text-xs">{p.data.materialNumber}</Mono>
              {p.data.descriptionAr && (
                <>
                  {' · '}
                  <span dir="rtl" lang="ar">
                    {p.data.descriptionAr}
                  </span>
                </>
              )}
            </span>
          </div>
        ) : null,
    },
    { colId: 'quantity', headerName: t('lines.quantity'), field: 'quantity', minWidth: 40, flex: 0.35, ...end },
    money('unitPrice', (l) => l.unitPrice, 64),
    money('discounts', (l) => l.salesDiscount + l.promotionDiscount + l.promotionCouponDiscount, 64, true),
    money('vat', (l) => l.taxValue, 52),
    money('total', (l) => l.grandTotal, 66),
    {
      colId: 'flags',
      headerName: t('lines.flags'),
      minWidth: 66,
      flex: 1,
      cellRenderer: (p: P) => {
        const l = p.data
        if (!l) return null
        return (
          <span className="flex flex-wrap items-center gap-1">
            {l.isVoided && <StatusBadge sev="bad">{t('lines.voided')}</StatusBadge>}
            {l.isReturn && <StatusBadge sev="warn">{l.returnReasonCode ?? t('lines.returnLine')}</StatusBadge>}
            {l.isGs1 && <StatusBadge sev="go">{t('lines.gs1')}</StatusBadge>}
            {l.deductibleGroup && <StatusBadge sev="go">{t('lines.insured')}</StatusBadge>}
            {l.lineType === 'SERVICE' && <StatusBadge sev="mute">{t('lines.service')}</StatusBadge>}
          </span>
        )
      },
    },
  ]
}

function LineDetail({ line, currency }: { line: ConsoleLine; currency: string }) {
  const { t } = useTranslation('pos-transactions')
  return (
    <div className="flex min-w-0 flex-col gap-3" data-line-detail={line.lineNumber}>
      <Card title={t('lines.detailTitle', { line: line.lineNumber })}>
        <Facts
          cols={3}
          rows={[
            [t('lines.material'), <Mono key="m">{line.materialNumber}</Mono>],
            [t('lines.barcode'), line.barcode ? <Mono key="b">{line.barcode}</Mono> : null],
            [t('lines.quantity'), <Ltr key="q">{`${line.quantity} ${line.unitOfMeasure}`}</Ltr>],
          ]}
        />
        {line.conditions.length ? <ConditionTable rows={line.conditions} currency={currency} /> : <Empty>{t('conditions.none')}</Empty>}
        <AddsUp line={line} currency={currency} />
      </Card>
      {/* 1014 · the line's picks (serials, batches, GS1), its returns and its insurance split plug in here. */}
    </div>
  )
}
