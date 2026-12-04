import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { CHART_TICK, CHART_TOOLTIP_STYLE } from '@/core/charts/chrome'
import { CHART_BOX_DIR, chartMirror } from '@/core/charts/direction'
import { CHART_INK, slotColour } from '@/core/charts/slots'
import { fsi } from '@/core/util/bidi'
import { num } from './DpGrid'
import type { ProjectionRow } from './shortages'

const NS = 'demand-planning-runs'
const AXIS_WIDTH = 56
/** Stock, what arrives and what the stores order are three entities: the first three slots, in fixed order. */
const STOCK = slotColour(0)
const INBOUND = slotColour(1)
const DRAW = slotColour(2)
/** Short is a state, not an entity: the reserved danger ink, and always named in the legend and the table. */
const SHORT = 'var(--danger)'

/**
 * An item's projected stock for 28 days (oms 1023, BackOffice 4722): two panes on one shared day axis, never one chart
 * with two y-axes (766 §E amendment 1). Above, the stock at the end of each day (never below zero); below, what arrives,
 * what the stores order, and the part of the orders not covered (short). The panes share a `syncId`, so hovering a day
 * shows both tooltips. It draws exactly the `rows` the table under it shows (`projectionRows`).
 *
 * The box is always LTR and mirrors through props (`@/core/charts/direction`).
 */
export default function ProjectionChart({ rows, item }: { rows: readonly ProjectionRow[]; item: string }) {
  const { t } = useTranslation(NS)
  const syncId = useId()
  const data = [...rows]
  const dayOf = new Map(rows.map((r) => [r.label, r.day]))
  const margin = { top: 8, right: 8, bottom: 4, left: 8 }
  const yAxis = (
    <YAxis
      orientation={chartMirror.valueAxisSide}
      tick={CHART_TICK}
      tickLine={false}
      axisLine={false}
      width={AXIS_WIDTH}
      allowDecimals={false}
      tickFormatter={(v: number) => num(v, 0)}
    />
  )
  const xAxis = (hide: boolean) => (
    <XAxis
      dataKey="label"
      scale="band"
      reversed={chartMirror.categoryReversed}
      tick={CHART_TICK}
      tickLine={false}
      axisLine={{ stroke: CHART_INK.axis }}
      interval="preserveStartEnd"
      minTickGap={12}
      hide={hide}
    />
  )
  const tooltip = (cursor: object) => (
    <Tooltip
      {...CHART_TOOLTIP_STYLE}
      cursor={cursor}
      labelFormatter={(l) => dayOf.get(String(l)) ?? String(l)}
      formatter={(v, name) => [num(typeof v === 'number' ? v : 0, 3), String(name)]}
    />
  )
  const series = [
    { key: 'stock', colour: STOCK, line: true },
    { key: 'inbound', colour: INBOUND, line: false },
    { key: 'draw', colour: DRAW, line: false },
    { key: 'short', colour: SHORT, line: false },
  ]
  // 🚩 LOGICAL EXCEPTION (logical-tailwind rule): the chart box is always LTR; the legend and pane titles anchor to the
  // reading start by the boot direction (`@/core/charts/direction`).
  const start = chartMirror.rtl ? 'text-right' : 'text-left'
  const paneTitle = (key: string) => (
    <div className={`px-2 text-xs font-medium text-muted-foreground ${start}`}>
      <bdi>{t(`projection.${key}`)}</bdi>
    </div>
  )
  return (
    <div
      dir={CHART_BOX_DIR}
      role="figure"
      aria-label={t('projection.chartAria', { item: fsi(item) })}
      className="flex min-w-0 flex-col gap-1"
      data-dp-projection-chart=""
      data-dp-chart-days={rows.length}
    >
      <ul className={`flex flex-wrap gap-x-3 gap-y-1 px-2 text-xs ${chartMirror.rtl ? 'flex-row-reverse' : ''}`} data-dp-chart-legend="">
        {series.map((s) => (
          <li key={s.key} className="inline-flex items-center gap-1" style={{ color: CHART_INK.legend }} data-dp-chart-series={s.key}>
            <span
              className={s.line ? 'inline-block h-0.5 w-3 rounded-full' : 'inline-block size-2.5 rounded-sm'}
              style={{ background: s.colour }}
              aria-hidden
            />
            <bdi>{t(`projection.series.${s.key}`)}</bdi>
          </li>
        ))}
      </ul>
      {paneTitle('stockPane')}
      <div style={{ height: 170 }} data-dp-chart-pane="stock">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} syncId={syncId} accessibilityLayer margin={margin}>
            <CartesianGrid vertical={false} stroke={CHART_INK.grid} />
            {xAxis(true)}
            {yAxis}
            {tooltip({ stroke: CHART_INK.axis })}
            <Line
              dataKey="stockQty"
              name={t('projection.series.stock')}
              stroke={STOCK}
              strokeWidth={2}
              dot={{ r: 3, fill: STOCK, strokeWidth: 0 }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      {paneTitle('flowPane')}
      <div style={{ height: 170 }} data-dp-chart-pane="flow">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} syncId={syncId} accessibilityLayer margin={margin} barGap={2} barCategoryGap="20%">
            <CartesianGrid vertical={false} stroke={CHART_INK.grid} />
            {xAxis(false)}
            {yAxis}
            {tooltip({ fill: CHART_INK.cursor })}
            <Bar dataKey="inboundQty" name={t('projection.series.inbound')} fill={INBOUND} radius={[3, 3, 0, 0]} isAnimationActive={false} />
            <Bar dataKey="drawQty" name={t('projection.series.draw')} fill={DRAW} radius={[3, 3, 0, 0]} isAnimationActive={false} />
            <Bar dataKey="shortQty" name={t('projection.series.short')} fill={SHORT} radius={[3, 3, 0, 0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
