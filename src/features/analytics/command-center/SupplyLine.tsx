import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { CHART_LEGEND_STYLE, CHART_TICK, CHART_TOOLTIP_STYLE } from '@/core/charts/chrome'
import { CHART_BOX_DIR, chartMirrorFor } from '@/core/charts/direction'
import { CHART_INK, slotColour } from '@/core/charts/slots'
import { dirOf } from '@/core/command-center-routes'
import type { CcLang } from '@/core/models/command-center'
import { percent } from './format'
import type { CcT } from './lang'
import type { SupplyLineRow } from './supply-view'

const AXIS_WIDTH = 48
/** One subject, two shares: lines sent in full and units sent, each its own slot (an entity's colour, never good or poor). */
const LINES = slotColour(0)
const UNITS = slotColour(1)

/**
 * The supply room's 13-week line (oms 1044): one row per night from the series' first to its last (`lineRows`). A night
 * that did not run, or ran on no line, has a null share and the line BREAKS there (`connectNulls` off): a gap, never a
 * zero. The colours are the palette's first two slots: no colour says good or poor (no limits are set).
 *
 * The box is always LTR and mirrors through props (`@/core/charts/direction`), by the PAGE's language (`?lang=`), not
 * the app's: the command center switches language without a reload.
 */
export default function SupplyLine({ rows, lang, t }: { rows: readonly SupplyLineRow[]; lang: CcLang; t: CcT }) {
  const mirror = chartMirrorFor(dirOf(lang))
  const linesName = t('supply.line.linesShare')
  const unitsName = t('supply.line.unitsShare')
  return (
    // 🚩 LOGICAL EXCEPTION (logical-tailwind rule): the chart box is always LTR and mirrors through its props.
    <div dir={CHART_BOX_DIR} className="h-60 w-full" role="img" aria-label={t('supply.line.aria')} data-cc-supply-chart>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={[...rows]} accessibilityLayer margin={{ top: 8, right: 8, bottom: 4, left: 8 }}>
          <CartesianGrid stroke={CHART_INK.grid} vertical={false} />
          <XAxis
            dataKey="night"
            reversed={mirror.categoryReversed}
            tick={CHART_TICK}
            tickLine={false}
            axisLine={{ stroke: CHART_INK.axis }}
            interval="preserveStartEnd"
            minTickGap={24}
          />
          <YAxis
            orientation={mirror.valueAxisSide}
            domain={[0, 1]}
            ticks={[0, 0.25, 0.5, 0.75, 1]}
            tick={CHART_TICK}
            tickLine={false}
            axisLine={false}
            width={AXIS_WIDTH}
            tickFormatter={(v: number) => percent(v, t)}
          />
          <Tooltip
            {...CHART_TOOLTIP_STYLE}
            formatter={(value, name) => [typeof value === 'number' ? percent(value, t) : t('supply.line.gap'), name]}
          />
          <Legend wrapperStyle={CHART_LEGEND_STYLE} />
          <Line type="linear" dataKey="share" name={linesName} stroke={LINES} strokeWidth={2} dot={false} connectNulls={false} isAnimationActive={false} />
          <Line type="linear" dataKey="unitsShare" name={unitsName} stroke={UNITS} strokeWidth={2} dot={false} connectNulls={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
