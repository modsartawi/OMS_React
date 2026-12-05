import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import type { ColDef } from 'ag-grid-community'
import { apiErrorMessage } from '@/core/api'
import type { ShadowDifferenceRow } from '@/core/models/demand-planning-forecast'
import ErrorBanner from '@/core/ui/ErrorBanner'
import StatusBadge from '@/core/ui/StatusBadge'
import { fsi } from '@/core/util/bidi'
import { BENCH_KEY, benchApi } from './bench-api'
import DpGrid, { num } from './DpGrid'
import { shadowSections, type ShadowSection } from './shadow-differences'
import { switchedOff } from './supply'

const NS = 'demand-planning-runs'
const K = 'comparison.shadow'

/**
 * The Comparison page's third comparison (oms 1049, BackOffice spec 4791): per calculation mode — the in-stock average (4793)
 * and the shelf minimum of slow items (4796) — the latest run of the warehouse that day that ran it in Shadow or On, and the
 * lines where the new quantity differs from today's, with the totals each way.
 *
 * Not drawn where no warehouse runs a mode other than Off (the route's 404), nor for a day no run of the warehouse ran one.
 */
export default function ShadowDifferences({ warehouse, day }: { warehouse: string; day: string }) {
  const { t } = useTranslation(NS)
  const differences = useQuery({
    queryKey: [...BENCH_KEY, 'shadow-differences', warehouse, day],
    queryFn: () => benchApi.shadowDifferences(warehouse, day),
    enabled: warehouse !== '',
    retry: false,
  })
  const sections = shadowSections(differences.data)
  if (differences.isError && switchedOff(differences.error)) return null
  if (differences.isError)
    return <ErrorBanner className="p-2.5" title={t(`${K}.failedTitle`)} message={apiErrorMessage(differences.error, t(`${K}.failed`))} />
  if (sections.length === 0) return null
  return (
    <section className="flex flex-col gap-3 border-t pt-3" data-dp-shadow-differences="">
      <div>
        <h2 className="text-base font-semibold">{t(`${K}.title`)}</h2>
        <p className="text-xs text-muted-foreground">{t(`${K}.hint`)}</p>
      </div>
      {sections.map((s) => (
        <ModeSection key={s.key} section={s} />
      ))}
    </section>
  )
}

function ModeSection({ section: s }: { section: ShadowSection }) {
  const { t } = useTranslation(NS)
  const columns = useMemo<ColDef<ShadowDifferenceRow>[]>(
    () => [
      { field: 'store', headerName: t(`${K}.col.store`), width: 90 },
      { field: 'item', headerName: t(`${K}.col.item`), width: 100 },
      { field: 'description', headerName: t(`${K}.col.description`), flex: 1, minWidth: 180, tooltipField: 'description' },
      {
        field: 'speedClass',
        headerName: t(`${K}.col.speedClass`),
        width: 130,
        valueFormatter: (p) => (p.value ? t(`speedClass.label.${p.value}`, { defaultValue: String(p.value) }) : ''),
      },
      { field: 'qtyToday', headerName: t(`${K}.${s.key}.today`), width: 140, type: 'numericColumn', valueFormatter: (p) => num(p.value, 3) },
      { field: 'qtyNew', headerName: t(`${K}.${s.key}.new`), width: 140, type: 'numericColumn', valueFormatter: (p) => num(p.value, 3) },
    ],
    [t, s.key],
  )
  return (
    <div className="flex flex-col gap-2" data-dp-shadow-mode={s.key}>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <h3 className="font-semibold">{t(`${K}.${s.key}.title`)}</h3>
        <StatusBadge sev={s.state === 'on' ? 'ok' : 'go'}>{t(`${K}.state.${s.state}`)}</StatusBadge>
        {s.failedStores > 0 && <StatusBadge sev="bad">{t(`${K}.failedStores`, { count: fsi(String(s.failedStores)) })}</StatusBadge>}
      </div>
      {s.none ? (
        <p className="text-sm" data-dp-shadow-none="">
          {t(`${K}.none`)}
        </p>
      ) : (
        <>
          <p className="text-sm" data-dp-shadow-totals={s.lines}>
            {t(`${K}.totals`, {
              lines: fsi(String(s.lines)),
              today: fsi(num(s.unitsToday, 3)),
              new: fsi(num(s.unitsNew, 3)),
              higher: fsi(String(s.higher)),
              lower: fsi(String(s.lower)),
            })}
          </p>
          {s.rows.length < s.lines && (
            <p className="text-xs text-muted-foreground">{t(`${K}.largest`, { shown: fsi(String(s.rows.length)), total: fsi(String(s.lines)) })}</p>
          )}
          <DpGrid rows={s.rows} columns={columns} rowId={(r) => `${r.store}|${r.item}`} marker={{ 'data-dp-shadow-lines': s.key }} />
        </>
      )}
    </div>
  )
}
