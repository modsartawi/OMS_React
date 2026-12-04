/**
 * Test-only (oms 947): one pharmacy's scorecard in the shape the shipped server sends (`GET CommandCenter/Scorecard/{store}`,
 * BackOffice `CommandCenterScorecard` / `CommandCenterMeasureLine`): raw values (growth and shares as fractions, the
 * basket in SAR, delivery as its order count with its two parts), stored colours (`new` on a new pharmacy's growth
 * measures, empty when not scored), the evidence as stored JSON text. No words: the page names and formats every figure.
 * P166 is an established, flagged pharmacy; `newStoreScorecard` a pharmacy with no comparable weeks last year.
 */
import type { CcMeasureLine, CcScorecard } from '@/core/models/command-center'

const m = (measure: string, colour: CcMeasureLine['colour'], value: number, peerValue: number, parts: CcMeasureLine[] = []): CcMeasureLine => ({
  measure,
  colour,
  value,
  peerValue,
  evidence: JSON.stringify({ peerGroup: 'B / Center', peers: 41 }),
  parts,
})

export function scorecardFixture(store = 'P166'): CcScorecard {
  return {
    night: '2026-11-21',
    store,
    peerGroup: 'B / Center',
    region: 'Center',
    mapColour: 'red',
    redCount: 3,
    isFlagged: true,
    isNew: false,
    dataAsOf: '2026-11-20T23:10:00',
    moneyBasis: 'SAR, including VAT',
    measures: [
      m('sales-growth', 'red', -0.091, 0.004),
      m('receipts-growth', 'red', -0.063, 0.001),
      m('basket', 'amber', 61.4, 68.1),
      m('dead-stock-share', 'green', 0.07, 0.11),
      m('loyalty-capture', 'red', 0.38, 0.52),
      m('delivery', 'green', 412, 0, [m('delivery-delivered-share', 'green', 0.96, 0.93), m('delivery-minutes', 'green', 41, 48)]),
    ],
    context: [m('insurance-share', '', 0.31, 0), m('days-of-cover', '', 46, 0)],
    clusterFit: null,
  }
}

export function newStoreScorecard(): CcScorecard {
  const card = scorecardFixture('P977')
  return {
    ...card,
    mapColour: 'green',
    redCount: 0,
    isFlagged: false,
    isNew: true,
    measures: card.measures.map((measure) =>
      measure.measure === 'sales-growth' || measure.measure === 'receipts-growth'
        ? { ...measure, colour: 'new', value: 0, peerValue: 0 }
        : measure.measure === 'delivery'
          ? // Under 20 delivery orders: kept with its figures, not scored (no colour), its parts not scored either.
            { ...measure, colour: '', value: 12, parts: measure.parts.map((p) => ({ ...p, colour: '' as const })) }
          : measure,
    ),
  }
}
