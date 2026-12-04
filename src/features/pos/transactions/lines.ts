/**
 * The pricing conditions as the console reads them (ticket 1013, BackOffice spec 4695). Pure.
 *
 * A line's price build-up: its PRICED conditions add up to the line's net, and with VAT (`MWST`) to its grand total.
 * Left out of the sum:
 * - the statistical rows (`isStatistical`: the patient / payer split, informational only);
 * - VAT, which is added after;
 * - origin `H`, a header condition's copy distributed onto the line — the header (line 0) row carries the money as its
 *   RATE (value structurally 0.000), and adding both counts a fee twice (BackOffice rule `header-condition-money`).
 */
import type { ConsoleAnswer, ConsoleCondition, ConsoleLine } from './wire'

/** Money is DECIMAL(18,3) on the wire: compare at three decimals, so 2-decimal and 3-decimal currencies both hold. */
const r3 = (x: number) => Math.round((x + Number.EPSILON) * 1000) / 1000

export const VAT_TYPE = 'MWST'

export const isPriced = (c: ConsoleCondition) => !c.isStatistical && c.conditionType !== VAT_TYPE && c.conditionOrigin !== 'H'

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
