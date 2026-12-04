/**
 * The pricing conditions as the console reads them (ticket 1013, BackOffice spec 4695). Pure.
 *
 * A line's price build-up: its PRICED conditions add up to the line's net, and with VAT (`MWST`) to its grand total —
 * the engine's own subtotal rule (SIS.Pricing `SubtotalCalculator`: every active, non-statistical condition that is not
 * tax and not a payment adds to `item.NetValue`). Left out of the sum:
 * - the statistical rows (`isStatistical`: the patient / payer split, informational only);
 * - VAT, which is added after;
 * - a payment condition (category `P`: a tender's share of the line), and an inactive one (`inactiveReason` set).
 *
 * Origin `H` — a header condition's copy distributed onto the line — IS priced: it carries the line's share of the header
 * condition's money, and the engine adds it to the line's net. What must never be summed with it is the header's own
 * line-0 row, whose money is its RATE (value structurally 0.000; BackOffice rule `header-condition-money`); line 0 is not a
 * line, so it is never in a line's list.
 */
import type { ConsoleAnswer, ConsoleCondition, ConsoleLine } from './wire'

/** Money is DECIMAL(18,3) on the wire: compare at three decimals, so 2-decimal and 3-decimal currencies both hold. */
const r3 = (x: number) => Math.round((x + Number.EPSILON) * 1000) / 1000

export const VAT_TYPE = 'MWST'

/** A payment condition: a tender's share of the line, never part of its net. */
export const PAYMENT_CATEGORY = 'P'

export const isPriced = (c: ConsoleCondition) =>
  !c.isStatistical && c.conditionType !== VAT_TYPE && c.conditionCategory !== PAYMENT_CATEGORY && c.inactiveReason === null

export function conditionsAddUp(line: Pick<ConsoleLine, 'netValue' | 'grandTotal' | 'conditions'>): { net: number; vat: number; total: number; matches: boolean } {
  const net = r3(line.conditions.filter(isPriced).reduce((a, c) => a + c.conditionValue, 0))
  const vat = r3(line.conditions.filter((c) => c.conditionType === VAT_TYPE && !c.isStatistical).reduce((a, c) => a + c.conditionValue, 0))
  const total = r3(net + vat)
  return { net, vat, total, matches: net === r3(line.netValue) && total === r3(line.grandTotal) }
}

export interface ConditionGroup {
  lineNumber: number
  /** Null for the header group (line 0). */
  line: ConsoleLine | null
  conditions: ConsoleCondition[]
}

const byStep = (a: ConsoleCondition, b: ConsoleCondition) => a.stepNumber - b.stepNumber || a.conditionCounter - b.conditionCounter

/** The Conditions tab: the header's line 0 first (only when it has a condition), then every line in order. */
export function conditionGroups(c: Pick<ConsoleAnswer, 'lines' | 'conditions'>): ConditionGroup[] {
  const header = c.conditions.filter((x) => x.lineNumber === 0).sort(byStep)
  const lines = [...c.lines].sort((a, b) => a.lineNumber - b.lineNumber)
  return [
    ...(header.length ? [{ lineNumber: 0, line: null, conditions: header }] : []),
    ...lines.map((l) => ({ lineNumber: l.lineNumber, line: l, conditions: c.conditions.filter((x) => x.lineNumber === l.lineNumber).sort(byStep) })),
  ]
}
