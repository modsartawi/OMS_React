import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useGridFilter, type CustomFilterProps } from 'ag-grid-react'
import ChecklistPicker, { type ChecklistOption } from '@/core/ui/ChecklistPicker'
import type { ReportCellValue } from './api'

/**
 * The result viewer's set filter on a key column (BackOffice spec 4822, "Viewer"): a check box per distinct value of the
 * column, read from the distinct-values door (`…/Tables/{key}/Values/{column}`). The console's own, since AG Grid's set
 * filter is Enterprise. The model is the server's `{ filterType: 'set', values }` — the infinite row model sends it to the
 * page door, which filters every row; nothing picked is no filter.
 */
export interface KeySetModel {
  filterType: 'set'
  values: ReportCellValue[]
}

/** What `gridColumns` hands the filter: the values' cache entry (per door set) and their read. */
export interface KeySetParams {
  valuesKey: readonly unknown[]
  loadValues: () => Promise<ReportCellValue[]>
}

/** An empty cell's pick (a value no column holds: the picker's values are strings). */
export const BLANK_VALUE = '\u0000blank'

const pickOf = (v: ReportCellValue) => (v === null || v === undefined ? BLANK_VALUE : String(v))

/** One option per distinct value; an empty cell drawn as `blank`. */
export function keySetOptions(values: readonly ReportCellValue[], blank: string): ChecklistOption[] {
  return values.map((v) => ({ value: pickOf(v), label: v === null || v === undefined ? blank : String(v), machine: true }))
}

/** The picks back to the values as the server holds them (a number stays a number, a blank is null). */
export function keySetModel(picks: readonly string[], values: readonly ReportCellValue[]): KeySetModel | null {
  if (picks.length === 0) return null
  const byPick = new Map(values.map((v) => [pickOf(v), v ?? null]))
  return { filterType: 'set', values: picks.map((p) => (byPick.has(p) ? byPick.get(p)! : p === BLANK_VALUE ? null : p)) }
}

type BodyProps = KeySetParams & {
  model: KeySetModel | null
  onModelChange: (model: KeySetModel | null) => void
}

/** The filter's body, apart from the grid's hook (drawn in markup tests). */
export function KeySetFilterBody({ valuesKey, loadValues, model, onModelChange }: BodyProps) {
  const { t } = useTranslation('report-viewer')
  const [query, setQuery] = useState('')
  const values = useQuery({ queryKey: valuesKey, queryFn: loadValues, staleTime: Infinity, retry: false })
  const list = values.data ?? []
  const picks = (model?.values ?? []).map(pickOf)
  return (
    <div className="w-72 p-3" data-key-set-filter="">
      <ChecklistPicker
        options={keySetOptions(list, t('filter.blank'))}
        picks={picks}
        onPicksChange={(next) => onModelChange(keySetModel(next, list))}
        query={query}
        onQueryChange={setQuery}
        loading={values.isPending}
        failed={values.isError}
        labels={{
          list: t('filter.list'),
          search: t('filter.search'),
          selectAllShown: t('filter.selectAllShown'),
          clear: t('filter.clear'),
          picked: (count) => t('filter.picked', { count }),
          empty: t('filter.empty'),
          noMatch: t('filter.noMatch'),
          loading: t('filter.loading'),
          failed: t('filter.failed'),
        }}
      />
    </div>
  )
}

/** The AG Grid custom filter: the server filters (infinite row model), so every row the grid holds passes. */
export function KeySetFilter(props: CustomFilterProps<unknown, unknown, KeySetModel> & KeySetParams) {
  useGridFilter({ doesFilterPass: () => true })
  return (
    <KeySetFilterBody
      valuesKey={props.valuesKey}
      loadValues={props.loadValues}
      model={props.model}
      onModelChange={props.onModelChange}
    />
  )
}
