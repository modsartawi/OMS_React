/**
 * The scorecard panel's pure half (oms 947; 1014 reads the shipped `CommandCenterScorecard`): a stored measure as the
 * panel draws it. The server stores raw figures and a colour; the page names the measure and formats its figures by
 * what the measure is (a growth or a share as a percent, the basket in SAR, delivery as its two parts). It computes no
 * figure and chooses no colour.
 */
import type { CcColour, CcMeasureLine } from '@/core/models/command-center'
import { fixed, percent, sar } from './format'
import type { CcT } from './lang'

export type MeasureState = 'scored' | 'new' | 'not-scored'

export interface MeasureView {
  key: string
  label: string
  state: MeasureState
  colour: CcColour | null
  own: string
  peer: string
}

const isColour = (c: string): c is CcColour => c === 'green' || c === 'amber' || c === 'red'

/** A stored colour's reading: `new` is a new pharmacy's growth measure, no colour a measure not scored. */
export const measureState = (colour: string): MeasureState => (colour === 'new' ? 'new' : isColour(colour) ? 'scored' : 'not-scored')

/** One figure of a measure, by what the measure is. */
export function figureOf(measure: string, value: number): string {
  switch (measure) {
    case 'basket':
      return sar(value, 2)
    case 'delivery-minutes':
      return `${fixed(value)} min`
    case 'delivery':
    case 'orders-by-channel':
    case 'days-of-cover':
      return fixed(value)
    default:
      // The growth measures and every share are fractions.
      return percent(value)
  }
}

/** Delivery is read through its two parts: the delivered share and the minutes, side by side. */
const twoParts = (line: CcMeasureLine, pick: (part: CcMeasureLine) => number): string | null => {
  const share = line.parts.find((p) => p.measure === 'delivery-delivered-share')
  const minutes = line.parts.find((p) => p.measure === 'delivery-minutes')
  return share && minutes ? `${figureOf(share.measure, pick(share))} · ${figureOf(minutes.measure, pick(minutes))}` : null
}

export function measureView(line: CcMeasureLine, t: CcT): MeasureView {
  const parts = line.measure === 'delivery'
  return {
    key: line.measure,
    label: t(`scorecard.measure.${line.measure}`, { defaultValue: line.measure }),
    state: measureState(line.colour),
    colour: isColour(line.colour) ? line.colour : null,
    own: (parts && twoParts(line, (p) => p.value)) || figureOf(line.measure, line.value),
    peer: (parts && twoParts(line, (p) => p.peerValue)) || figureOf(line.measure, line.peerValue),
  }
}

/** A context figure (no colour): its name and its value. */
export const contextView = (line: CcMeasureLine, t: CcT): { key: string; label: string; value: string } => ({
  key: line.measure,
  label: t(`scorecard.context.${line.measure}`, { defaultValue: line.measure }),
  value: figureOf(line.measure, line.value),
})
