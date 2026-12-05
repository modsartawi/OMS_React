import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ColDef } from 'ag-grid-community'
import { ORDER_TYPES, type TypedLine } from '@/core/models/demand-planning-other-orders'
import Field from '@/core/ui/Field'
import Select from '@/core/ui/Select'
import { readTypeFilter, typeParts, writeTypeFilter, type TypeFilterStore } from './order-types'

/** The words live in the other orders' own namespace (spec 4716), so spec 4715's edits of `demand-planning-runs` never meet them. */
const NS = 'demand-planning-other-orders'

function session(): TypeFilterStore | null {
  try {
    return typeof window === 'undefined' ? null : window.sessionStorage
  } catch {
    return null
  }
}

/** The order-type filter kept for the session (oms 1035): what the Order page sets, the Release and Unmet pages read. */
export function useOrderTypeFilter(): [string, (type: string) => void] {
  const [type, setType] = useState(() => readTypeFilter(session()))
  const set = useCallback((next: string) => {
    writeTypeFilter(session(), next)
    setType(next)
  }, [])
  return [type, set]
}

/** The filter, shown only while a line of an extra order is in view (`typeView(...).show`). */
export function OrderTypeFilter({ value, onChange }: { value: string; onChange: (type: string) => void }) {
  const { t } = useTranslation(NS)
  return (
    <Field label={t('typeFilter.label')}>
      <Select value={value} onChange={(e) => onChange(e.target.value)} data-dp-order-type="">
        <option value="">{t('typeFilter.all')}</option>
        {ORDER_TYPES.map((type) => (
          <option key={type} value={type}>
            {t(`type.${type}`)}
          </option>
        ))}
      </Select>
    </Field>
  )
}

/**
 * The three columns a page adds while an extra order is in view: the line's types (a merged line names both, "Regular +
 * Manual"), and its regular and extra quantities apart. `get` reads the typed part of a row (a row may hold it nested).
 */
export function orderTypeColumns<T>(t: (key: string) => string, get: (row: T) => TypedLine | undefined): ColDef<T>[] {
  const label = (row: T | undefined) => {
    const line = row ? get(row) : undefined
    return line ? typeParts(line).map((p) => t(`${NS}:type.${p}`)).join(' + ') : ''
  }
  // A number (or null for not known), never text: a numeric column sorts 9, 10, 100, not 10, 100, 9.
  const qty = (row: T | undefined, part: 'regularQty' | 'extraQty'): number | null => {
    const line = row ? get(row) : undefined
    if (!line) return null
    const value = part === 'extraQty' ? (line.extraQty ?? 0) : (line.regularQty ?? (line.extraQty ? 0 : undefined))
    return value === undefined ? null : value
  }
  return [
    {
      colId: 'orderType',
      headerName: t(`${NS}:typeCol.type`),
      width: 150,
      valueGetter: (p) => label(p.data),
      tooltipValueGetter: (p) => label(p.data),
    },
    {
      colId: 'regularQty',
      headerName: t(`${NS}:typeCol.regularQty`),
      width: 110,
      type: 'numericColumn',
      valueGetter: (p) => qty(p.data, 'regularQty'),
    },
    {
      colId: 'extraQty',
      headerName: t(`${NS}:typeCol.extraQty`),
      width: 100,
      type: 'numericColumn',
      valueGetter: (p) => qty(p.data, 'extraQty'),
    },
  ]
}
