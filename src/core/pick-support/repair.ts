// The repair menu's pure rules (spec 5019, ADR 0159 "Pick support repairs may override a guard by name"; oms 1074 over
// BackOffice 5020, oms 1076 over 5024). No React, no `t`.
//
// 🚩 The server re-checks every repair under the source lock and the row lock. These rules only say which entries the
// menu offers for a document (and, when one does not apply, why — an i18n key under `repair.why`), what the request
// carries, and how its answer is read.
//
// THE HOME OF EVERY NAMED REPAIR. A later repair (5023 waive, 5029 reopen, 5030 remove unit, 5031 move store) adds:
//   1. one entry to `PICK_SUPPORT_REPAIRS` — its id, its scope, when it applies, the refusals that mean "moved on";
//   2. its door to `pickSupportApi` (`core/pick-support/api.ts`);
//   3. its words under `repair.<id>` in both locales, and its body in `RepairDialog.tsx`.
// The dialog's contract (reason + complaint ref, the server's PICK code and sentence on refusal, the store's words on
// success) is the dialog's, not the repair's.

import type { PickSupportRepairRequest, PickSupportRepairResult } from '@/core/models/pick-support'
import { pickSupportFailure } from './failure'

/** The sources a repair covers (BackOffice `PickSupportRepairs.Sources`); any other is refused `PICK-00238`. */
export const REPAIR_SOURCES = ['OMS', 'NPHS', 'WSFT', 'WP', 'WASL'] as const

/** The ends an unvoid may take back (BackOffice `PickSupportRepairs.UnvoidableReasons`). */
export const UNVOIDABLE_REASONS = ['EXPIRED', 'DELIVERED_UNSOLD', 'SUPPORT_RELEASED'] as const

/** A unit a unit-scoped repair may act on. */
export interface RepairUnit {
  lineNumber: number
  pickIndex: number
  gtin: string
  serialNumber: string
  serialWithheld?: boolean
  batchLot?: string
  expiryDate?: string
}

/** What the menu reads off a document — the approval list's row or the diagnosis's document, mapped by the caller. */
export interface RepairDocument {
  documentNo: string
  sourceType: string
  state: string
  voidReason: string
  units: RepairUnit[]
}

/** Why an entry does not apply (`repair.why.<key>`). */
export type RepairWhyNot = 'sourceNotCovered' | 'notEnded' | 'otherEnd' | 'notLive' | 'noUnits'

export type RepairId = 'unvoid' | 'swapSerial'

interface RepairDefinition {
  id: RepairId
  /** `document`: acts on the document; `unit`: the dialog chooses one of its units. */
  scope: 'document' | 'unit'
  /** `null` when it applies. Checked after the source is covered. */
  whyNot: (d: RepairDocument) => RepairWhyNot | null
  /** Refusals that mean the document moved on: Refresh, never a second press. Not found and not covered are every repair's. */
  staleCodes: readonly string[]
}

const norm = (v: string | null | undefined) => (v ?? '').trim().toUpperCase()

/** The registry, in menu order. */
export const PICK_SUPPORT_REPAIRS: readonly RepairDefinition[] = [
  {
    // BackOffice 5020: VOIDED / PUTBACK by an unvoidable end → COMPLETE.
    id: 'unvoid',
    scope: 'document',
    whyNot: (d) => {
      const state = norm(d.state)
      if (state !== 'VOIDED' && state !== 'PUTBACK') return 'notEnded'
      return (UNVOIDABLE_REASONS as readonly string[]).includes(norm(d.voidReason)) ? null : 'otherEnd'
    },
    // Not applicable, source live again, source sold, a unit sold since.
    staleCodes: ['PICK-00239', 'PICK-00240', 'PICK-00241', 'PICK-00242'],
  },
  {
    // BackOffice 5024: a unit's box replaced on an OPEN or COMPLETE document.
    id: 'swapSerial',
    scope: 'unit',
    whyNot: (d) => {
      const state = norm(d.state)
      if (state !== 'OPEN' && state !== 'COMPLETE') return 'notLive'
      return d.units.length === 0 ? 'noUnits' : null
    },
    // Not OPEN / COMPLETE any more. Another article, held or sold are the box's: another paste may pass.
    staleCodes: ['PICK-00248'],
  },
]

export interface RepairMenuEntry {
  id: RepairId
  scope: 'document' | 'unit'
  why: RepairWhyNot | null
}

/** Every registered repair for this document, with why it does not apply (`null` = offered). */
export function repairMenu(d: RepairDocument): RepairMenuEntry[] {
  const covered = (REPAIR_SOURCES as readonly string[]).includes(norm(d.sourceType))
  return PICK_SUPPORT_REPAIRS.map((r) => ({ id: r.id, scope: r.scope, why: covered ? r.whyNot(d) : 'sourceNotCovered' }))
}

/** The reason and the reference, trimmed as the server would. No actor: the session is the actor. */
export function repairBody(reason: string, complaintRef: string): PickSupportRepairRequest {
  return { reason: reason.trim(), complaintRef: complaintRef.trim() }
}

/**
 * How a repair's answer reads:
 * - `done` — the repair stands (a 200), even when its `document` re-read is null. Never pressed again.
 * - `denied` — a bodiless 403: no `PickSupportRepair,06`.
 * - `refused` — the server's sentence with its code. A code that says the document moved on offers Refresh and no
 *   second press; any other (a blank field `PICK-00225`, an unreadable box `PICK-00003`, another article / held / sold
 *   box) keeps the input and lets the agent send again.
 */
export type RepairOutcome =
  | { kind: 'done'; result: PickSupportRepairResult }
  | { kind: 'denied' }
  | { kind: 'refused'; code: string | null; message: string; offerRefresh: boolean; canResend: boolean }

/** Every repair's "moved on": the document is gone, or its source is not one a repair covers. */
const ALWAYS_STALE = ['PICK-00001', 'PICK-00238']

export function repairOutcome(
  repair: RepairId,
  settled: { result: PickSupportRepairResult } | { error: unknown },
  fallback: string,
): RepairOutcome {
  if ('result' in settled) return { kind: 'done', result: settled.result }
  const failure = pickSupportFailure(settled.error, fallback)
  if (failure.kind === 'denied') return failure
  const own = PICK_SUPPORT_REPAIRS.find((r) => r.id === repair)?.staleCodes ?? []
  const stale = failure.code !== null && (ALWAYS_STALE.includes(failure.code) || own.includes(failure.code))
  return { ...failure, offerRefresh: stale, canResend: !stale }
}
