import type { TFunction } from 'i18next'
import type { ColDef, ICellRendererParams } from 'ag-grid-community'
import { Link } from 'react-router'
import type { DispatchDeliveryRow } from '@/core/models/dispatch-scorecard'
import { pinStart } from '@/core/theme/direction'
import Ltr from '@/core/ui/Ltr'
import { formatPair } from '@/core/util/bidi'
import { formatDateTime } from '@/core/util/date-format'
import { formatMoney3 } from '@/core/util/number-format'
import {
  DELIVERY_COLUMNS,
  afterTakeText,
  failedTakeText,
  outcomeText,
  runnerUpGapText,
  secondsText,
  yesNoText,
  type DeliveryColumn,
} from './deliveries'

const SECONDS: ReadonlySet<DeliveryColumn> = new Set(['secondsToTake', 'secondsToFirstAnswer', 'winnerSeconds', 'runnerUpGapSeconds'])
const TEXT_CODES: ReadonlySet<DeliveryColumn> = new Set(['orderNumber', 'deliveryType', 'channel', 'takenByStaff', 'fallbackParty'])
const TIMES: ReadonlySet<DeliveryColumn> = new Set(['openedAt', 'deliveredAt'])

/**
 * The Deliveries grid (oms 1011): one row per competed delivery, the columns of `DELIVERY_COLUMNS` in order. A figure
 * that does not apply is blank (the workbook's empty cell); the delivery opens its details. Every column the workbook
 * carries that the grid does not is in the Excel export.
 */
export function deliveryColumns(t: TFunction): ColDef<DispatchDeliveryRow>[] {
  const tt = t as unknown as (key: string, options?: Record<string, unknown>) => string
  return DELIVERY_COLUMNS.map((col) => column(col, t, tt))
}

function column(
  col: DeliveryColumn,
  t: TFunction,
  tt: (key: string, options?: Record<string, unknown>) => string,
): ColDef<DispatchDeliveryRow> {
  const base: ColDef<DispatchDeliveryRow> = {
    colId: col,
    headerName: t(`deliveries.column.${col}`),
    minWidth: 96,
    sortable: true,
    ...(t(`deliveries.columnHint.${col}`, { defaultValue: '' }) ? { headerTooltip: t(`deliveries.columnHint.${col}`) } : {}),
  }
  if (SECONDS.has(col))
    return {
      ...base,
      field: col as keyof DispatchDeliveryRow,
      type: 'numericColumn',
      cellClass: 'text-end tabular-nums',
      minWidth: 90,
      valueFormatter: ({ value, data }) =>
        col === 'runnerUpGapSeconds' && data ? runnerUpGapText(data, tt) : secondsText(value as number | null),
    }
  if (TIMES.has(col))
    return {
      ...base,
      field: col as keyof DispatchDeliveryRow,
      minWidth: 140,
      valueFormatter: ({ value }) => formatDateTime(value as string | null),
    }
  if (TEXT_CODES.has(col))
    return {
      ...base,
      field: col as keyof DispatchDeliveryRow,
      cellClass: 'font-mono text-[12px]',
    }
  switch (col) {
    case 'deliveryNumber':
      return {
        ...base,
        field: 'deliveryNumber',
        pinned: pinStart,
        minWidth: 130,
        cellClass: 'font-mono text-[12px]',
        cellRenderer: ({ data }: ICellRendererParams<DispatchDeliveryRow>) =>
          data?.deliveryNumber ? (
            <Link
              to={`/oms/delivery/${encodeURIComponent(data.deliveryNumber)}`}
              className="text-primary hover:underline"
              data-sc-delivery={data.deliveryNumber}
            >
              <Ltr>{data.deliveryNumber}</Ltr>
            </Link>
          ) : null,
      }
    case 'customerCity':
      return {
        ...base,
        minWidth: 120,
        valueGetter: ({ data }) => data?.customerCity || data?.customerCityCode || '',
      }
    case 'orderValue':
      return {
        ...base,
        field: 'orderValue',
        type: 'numericColumn',
        cellClass: 'text-end tabular-nums',
        valueFormatter: ({ value }) => (typeof value === 'number' ? formatMoney3(value) : ''),
      }
    case 'outcome':
      return {
        ...base,
        minWidth: 200,
        valueGetter: ({ data }) => (data ? outcomeText(data, tt) : ''),
        tooltipValueGetter: ({ value }) => value as string,
      }
    case 'winner':
      return {
        ...base,
        minWidth: 150,
        valueGetter: ({ data }) => (data ? formatPair(data.awardedParty, data.winnerName) : ''),
      }
    case 'winnerKm':
      return {
        ...base,
        field: 'winnerKm',
        type: 'numericColumn',
        cellClass: 'text-end tabular-nums',
        minWidth: 80,
        valueFormatter: ({ value }) => (typeof value === 'number' ? value.toFixed(2) : ''),
      }
    case 'failedTake':
      return {
        ...base,
        minWidth: 80,
        cellDataType: false,
        valueGetter: ({ data }) => (data ? failedTakeText(data, tt) : ''),
      }
    case 'nearestWon':
    case 'promiseKept':
      return {
        ...base,
        minWidth: 80,
        cellDataType: false,
        valueGetter: ({ data }) => yesNoText(data?.[col] as boolean | null | undefined, tt),
      }
    case 'afterTakeOutcome':
      return {
        ...base,
        minWidth: 180,
        valueGetter: ({ data }) => (data ? afterTakeText(data, tt) : ''),
        tooltipValueGetter: ({ value }) => value as string,
      }
    case 'otoCourier':
      return { ...base, field: 'otoCourier', minWidth: 120 }
    default:
      return base
  }
}
