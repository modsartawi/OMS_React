import type { GuardLineOutcome, GuardSuggestion } from '@/core/insurance-rules/guard-check'
import type { GuardChannel, GuardSeverity, Says } from '@/core/insurance-rules/model'

// The simulator's request and answer (BackOffice spec 3126, door 3140; oms ticket 612). An author types one request
// — channel, store, payer, policy, class, the lines — and a patient key; HQ runs the guard DRAFT over it and answers
// each line's outcome, the rules that fired, and the trace of every condition it read (true / false / unknown).
// Shapes from the brief's "HQ contract: simulate and back-test (3140)" as BUILT; fields marked GUESS are 612's. Pure.

export const SIM_CHANNELS: readonly GuardChannel[] = ['nphies', 'waseel', 'oms', 'bupa']

// ── The request ───────────────────────────────────────────────────────────────────────────

export interface SimLineBody {
  /** The line's number in the request, from 1. */
  line: number
  item: string
  qty: number
  unit: string
  daysSupply?: number
  icd: string[]
  price: number
}

export interface SimulateBody {
  request: {
    channel: GuardChannel
    store: string
    /** GUESS (612): a blank payer / policy / class is sent as null. */
    payer: string | null
    policy: string | null
    class: string | null
    /** Not typed on this screen (3140 takes it optional). */
    user?: string
    /** The patient's date of birth (`yyyy-MM-dd`): what a rule reads as the patient's age. Only when typed. */
    dob?: string
    gender?: string
    /** The NPHIES claim type a rule reads as `request.claimType` (spec 3972). Only when picked. */
    claimType?: string
    /** `submit` or `dispense`, a rule's `request.checkpoint` (spec 3972). Only when picked; HQ reads none as `submit`. */
    checkpoint?: SimCheckpoint
    /**
     * The payer's eligibility answer, as far as the screen types it: the policy's end date, read by HQ's eligibility parser
     * as `eligibility.coverage.periodEnd` (Bupa's answer shape: `policyEndDate`). Only when typed.
     */
    eligibility?: { source: 'bupa'; answer: { policyEndDate: string } }
    lines: SimLineBody[]
  }
  patientKey: string
  /**
   * An unsaved edit to run instead of the saved draft. Never sent from this screen: the guard editor (608) keeps its
   * unsaved document in its own page state, which the simulator cannot reach, so HQ runs the SAVED draft.
   */
  document?: unknown
}

/** One line as typed: every value a string, read by `simulateBody`. */
export interface SimLineForm {
  item: string
  qty: string
  unit: string
  daysSupply: string
  /** ICD-10-AM codes, typed comma- or space-separated. */
  icd: string
  price: string
}

/** The NPHIES claim types (spec 3972): institutional 0, pharmacy 2, professional 3, oral 4, vision 6. */
export const SIM_CLAIM_TYPES = ['0', '2', '3', '4', '6'] as const
export const SIM_CHECKPOINTS = ['submit', 'dispense'] as const
export type SimCheckpoint = (typeof SIM_CHECKPOINTS)[number]

export interface SimForm {
  channel: GuardChannel
  store: string
  payer: string
  policy: string
  class: string
  patientKey: string
  /** Blank: not sent, so a rule reading it cannot decide (as on every channel but NPHIES). */
  claimType: string
  /** Blank: not sent (HQ reads a submit). */
  checkpoint: '' | SimCheckpoint
  /** `yyyy-MM-dd` from a date input; blank: not sent. */
  dob: string
  /** `yyyy-MM-dd` from a date input; blank: not sent. */
  policyEnd: string
  lines: SimLineForm[]
}

/** GUESS (612): the brief names `unit`, not its words; a new line starts in pieces (`PC`). */
export const emptyLine = (): SimLineForm => ({ item: '', qty: '1', unit: 'PC', daysSupply: '', icd: '', price: '' })
export const emptySimForm = (): SimForm => ({
  channel: 'nphies',
  store: '',
  payer: '',
  policy: '',
  class: '',
  patientKey: '',
  claimType: '',
  checkpoint: '',
  dob: '',
  policyEnd: '',
  lines: [emptyLine()],
})

export type SimField = 'store' | 'patientKey' | 'dob' | 'policyEnd' | 'lines' | 'item' | 'qty' | 'unit' | 'daysSupply' | 'price'
export type SimProblemKind = 'required' | 'positive' | 'wholeNumber' | 'amount' | 'date'
export interface SimProblem {
  field: SimField
  /** A line's number, from 1. */
  line?: number
  problem: SimProblemKind
}

/** Codes typed comma-, semicolon- or space-separated: upper-cased, repeats dropped. */
export function parseCodes(text: string): string[] {
  const out: string[] = []
  for (const c of text.split(/[\s,;]+/)) {
    const code = c.trim().toUpperCase()
    if (code && !out.includes(code)) out.push(code)
  }
  return out
}

const WHOLE = /^\d+$/
const AMOUNT = /^\d+(\.\d+)?$/
const blankToNull = (s: string): string | null => (s.trim() ? s.trim() : null)
const DATE = /^\d{4}-\d{2}-\d{2}$/

/** The typed form → the brief's body, or what is missing / wrong (request fields first, then line by line). */
export function simulateBody(form: SimForm): { body: SimulateBody | null; problems: SimProblem[] } {
  const problems: SimProblem[] = []
  if (!form.store.trim()) problems.push({ field: 'store', problem: 'required' })
  if (!form.patientKey.trim()) problems.push({ field: 'patientKey', problem: 'required' })
  const dob = form.dob.trim()
  const policyEnd = form.policyEnd.trim()
  if (dob && !DATE.test(dob)) problems.push({ field: 'dob', problem: 'date' })
  if (policyEnd && !DATE.test(policyEnd)) problems.push({ field: 'policyEnd', problem: 'date' })
  if (form.lines.length === 0) problems.push({ field: 'lines', problem: 'required' })
  const lines: SimLineBody[] = form.lines.map((l, i) => {
    const line = i + 1
    const item = l.item.trim()
    const qty = l.qty.trim()
    const unit = l.unit.trim()
    const days = l.daysSupply.trim()
    const price = l.price.trim()
    if (!item) problems.push({ field: 'item', line, problem: 'required' })
    if (!WHOLE.test(qty)) problems.push({ field: 'qty', line, problem: 'wholeNumber' })
    else if (Number(qty) <= 0) problems.push({ field: 'qty', line, problem: 'positive' })
    if (!unit) problems.push({ field: 'unit', line, problem: 'required' })
    if (days && !WHOLE.test(days)) problems.push({ field: 'daysSupply', line, problem: 'wholeNumber' })
    if (!AMOUNT.test(price)) problems.push({ field: 'price', line, problem: 'amount' })
    // The brief's key order: line, item, qty, unit, daysSupply (only when typed), icd, price.
    return { line, item, qty: Number(qty), unit, ...(days ? { daysSupply: Number(days) } : {}), icd: parseCodes(l.icd), price: Number(price) }
  })
  if (problems.length) return { body: null, problems }
  return {
    body: {
      request: {
        channel: form.channel,
        store: form.store.trim(),
        payer: blankToNull(form.payer),
        policy: blankToNull(form.policy),
        class: blankToNull(form.class),
        // Only what was typed: a fact left blank stays unknown, as it is on a request that does not carry it.
        ...(dob ? { dob } : {}),
        ...(form.claimType ? { claimType: form.claimType } : {}),
        ...(form.checkpoint ? { checkpoint: form.checkpoint } : {}),
        ...(policyEnd ? { eligibility: { source: 'bupa' as const, answer: { policyEndDate: policyEnd } } } : {}),
        lines,
      },
      patientKey: form.patientKey.trim(),
    },
    problems,
  }
}

/** A field's problem on screen, or undefined. */
export const problemOf = (problems: readonly SimProblem[], field: SimField, line?: number): SimProblem | undefined =>
  problems.find((p) => p.field === field && p.line === line)

// ── The answer ────────────────────────────────────────────────────────────────────────────

export type TraceValue = true | false | 'unknown'

/** One condition HQ read: its rule, its place in the rule (the Validate `blockPath` grammar), and its value. */
export interface SimTrace {
  ruleId: string
  blockPath: string
  /** GUESS (612): the value AFTER the condition's NOT, as the sentence reads (NOT folded in). */
  value: TraceValue
  /** GUESS (612): the brief names `why`, not its shape — read as EN + AR, or one text. */
  why?: Says | string | null
}

export interface SimFired {
  ruleId: string
  /** The published version the rule answered from (null for a draft-only rule). */
  version?: number | null
  severity: GuardSeverity
  en: string
  ar: string
  codes?: { conflict?: string | null; nphies?: string | null } | null
  suggestion?: GuardSuggestion | null
}

/** A line's category is not the guard Simulate's: it comes from `Categories/Simulate` (`./category`, 617). */
export interface SimLineResult {
  /** The request line it answers (the body's `line`). */
  line: number
  outcome: GuardLineOutcome
  fired: SimFired[]
  /** GUESS (612): the rules that could not decide on this line (a fact unknown), read as their ids. */
  unknowns: string[]
  trace: SimTrace[]
}

/** The rule ids a line could not decide, whatever spelling HQ used (`"G-007"` or `{ ruleId }`). */
export function lineUnknowns(line: Pick<SimLineResult, 'unknowns'>): string[] {
  const out: string[] = []
  for (const u of (line.unknowns ?? []) as unknown[]) {
    const id = typeof u === 'string' ? u : u && typeof u === 'object' && 'ruleId' in u ? String((u as { ruleId: unknown }).ruleId) : ''
    if (id && !out.includes(id)) out.push(id)
  }
  return out
}

export interface SimulateResult {
  /** One per request line, in the request's order. */
  lines: SimLineResult[]
}
