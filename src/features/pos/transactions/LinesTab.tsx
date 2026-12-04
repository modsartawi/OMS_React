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
import type { ConsoleAnswer, ConsoleLine, ReturnDoc } from './wire'
import { deductionText, formatAmount } from './words'
import { AddsUp, ConditionTable } from './ConditionTable'
import { Amount, Card, Empty, Facts, Mono, Td, Th, stamp } from './parts'
import { TrxLink } from './ReturnsTab'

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
 * expands under it into how it was priced — its conditions, with the check that they explain its money — and (ticket 1014,
 * door 4698) its insurance split, its picks (serials, batches, GS1), its rule units and what came back of it.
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
      {line ? <LineDetail line={line} currency={currency} isReturn={c.header.isReturn} returns={c.returns.returns} /> : <Empty>{t('lines.pick')}</Empty>}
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
    valueFormatter: (p) => (neg ? ((p.value as number) ? deductionText(p.value as number, currency) : '') : formatAmount(p.value as number, currency)),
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

function LineDetail({ line, currency, isReturn, returns }: { line: ConsoleLine; currency: string; isReturn: boolean; returns: ReturnDoc[] }) {
  const { t } = useTranslation('pos-transactions')
  const insured = line.deductibleGroup !== null || line.receivableAmount > 0 || line.deductibleAmount > 0
  // Only what counts came back (a voided or open return gave nothing back).
  const backs = returns.filter((r) => r.counts).flatMap((r) => r.lines.filter((k) => k.originalLineNumber === line.lineNumber).map((k) => ({ r, k })))
  return (
    <div className="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(300px,1fr))] gap-3" data-line-detail={line.lineNumber}>
      <Card title={t('lines.detailTitle', { line: line.lineNumber })} className="col-span-full">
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

      {insured && (
        <Card title={t('lines.insuranceSplit')}>
          <div data-line-insurance={line.lineNumber}>
            <Facts
              cols={3}
              rows={[
                [t('lines.group'), line.deductibleGroup ? <Mono key="g">{line.deductibleGroup}</Mono> : null],
                [t('lines.category'), line.insuranceItemCategory],
                [t('lines.approvedQty'), line.approvedQuantity !== null ? <Ltr key="aq">{line.approvedQuantity}</Ltr> : null],
                [t('lines.patientShare'), <Amount key="d" v={line.deductibleAmount} currency={currency} strong />],
                [t('lines.patientVat'), <Amount key="dv" v={line.deductibleVat} currency={currency} />],
                [t('lines.payerShare'), <Amount key="r" v={line.receivableAmount} currency={currency} strong />],
                [t('lines.payerVat'), <Amount key="rv" v={line.receivableVat} currency={currency} />],
                [t('lines.uncovered'), <Amount key="u" v={line.uncoveredAmount + line.uncoveredVat} currency={currency} />],
              ]}
            />
          </div>
          {line.calculatedDeductible > line.deductibleAmount && (
            <p className="text-xs text-attention-800">{t('lines.capped', { calculated: formatAmount(line.calculatedDeductible, currency) })}</p>
          )}
        </Card>
      )}

      <Card title={t('lines.picksTitle', { n: line.picks.length })}>
        {line.picks.length ? (
          <table className="w-full table-fixed text-[0.8125rem]" data-line-picks={line.picks.length}>
            <colgroup>
              <col className="w-14" />
              <col />
              <col className="w-20" />
              <col className="w-10" />
              <col className="w-24" />
            </colgroup>
            <thead>
              <tr>
                <Th>{t('lines.pickKind')}</Th>
                <Th>{t('lines.pickId')}</Th>
                <Th>{t('lines.expiry')}</Th>
                <Th end>{t('lines.quantity')}</Th>
                <Th>{t('lines.rsd')}</Th>
              </tr>
            </thead>
            <tbody>
              {line.picks.map((p) => (
                <tr key={p.pickIndex}>
                  <Td>
                    <Mono className="text-xs">{p.kind}</Mono>
                  </Td>
                  <Td className="truncate">
                    <span className="flex min-w-0 flex-col leading-tight">
                      {p.serialNumber && <Mono className="truncate">{t('lines.serial', { n: p.serialNumber })}</Mono>}
                      {p.batch && <Mono className="truncate text-xs text-muted-foreground">{t('lines.batch', { n: p.batch })}</Mono>}
                      {p.lot && p.lot !== p.batch && <Mono className="truncate text-xs text-muted-foreground">{t('lines.lot', { n: p.lot })}</Mono>}
                      {p.gtin && <Mono className="truncate text-xs text-muted-foreground">{t('lines.gtin', { n: p.gtin })}</Mono>}
                    </span>
                  </Td>
                  <Td>
                    <Ltr>{p.expiry ?? ''}</Ltr>
                  </Td>
                  <Td end>
                    <Ltr>{p.quantity}</Ltr>
                  </Td>
                  <Td>{p.rsdState && <StatusBadge sev={p.rsdState === 'DISPENSED' || p.rsdState === 'CHECKED' ? 'ok' : 'warn'}>{p.rsdState}</StatusBadge>}</Td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty>{t('lines.noPick')}</Empty>
        )}
      </Card>

      <Card title={t('lines.returnsTitle')}>
        {isReturn ? (
          <Empty>{t('lines.isReturnLine')}</Empty>
        ) : (
          <div className="flex flex-col gap-1 text-[0.8125rem]" data-line-returned={line.returnedQuantity}>
            <p>{t('lines.returnedOf', { returned: line.returnedQuantity, sold: line.quantity, left: line.quantity - line.returnedQuantity })}</p>
            {backs.length > 0 && (
              <ul className="flex flex-col gap-0.5">
                {backs.map(({ r, k }) => (
                  <li key={`${r.transactionId}-${k.returnLineNumber}`} className="flex flex-wrap items-center gap-2">
                    <TrxLink id={r.transactionId}>{r.receiptNumber}</TrxLink>
                    <Ltr>{stamp(r.completedAt).slice(0, 16)}</Ltr>
                    <Ltr>{`× ${k.quantity}`}</Ltr>
                    <Amount v={k.amount} currency={currency} />
                    {r.kind === 'ExchangeReturn' && <StatusBadge sev="go">{t('lines.exchange')}</StatusBadge>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </Card>

      {line.ruleUnits.length > 0 && (
        <Card title={t('lines.ruleUnits')}>
          <table className="w-full text-[0.8125rem]" data-line-rule-units={line.ruleUnits.length}>
            <thead>
              <tr>
                <Th>{t('lines.unit')}</Th>
                <Th end>{t('lines.unitNet')}</Th>
                <Th end>{t('lines.discount')}</Th>
                <Th end>{t('lines.unitPaid')}</Th>
              </tr>
            </thead>
            <tbody>
              {line.ruleUnits.map((u) => (
                <tr key={u.unitIndex} data-rule-unit-discounted={u.discount ? 'yes' : 'no'}>
                  <Td>
                    <Ltr>{u.unitIndex}</Ltr>
                  </Td>
                  <Td end>
                    <Amount v={u.net} currency={currency} />
                  </Td>
                  <Td end>{u.discount ? <Amount v={u.discount} currency={currency} neg /> : ''}</Td>
                  <Td end>
                    <Amount v={u.paid} currency={currency} strong />
                  </Td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  )
}
