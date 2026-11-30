// Bulk role changes (a Role change file, CONTEXT.md) — the pure half. Text in, a plan out; the
// dialog owns the network. Every classification is a KEY (`roleChanges.issue.<key>`,
// `roleChanges.skip.<key>`, `roleChanges.outcome.<key>`) the dialog resolves.
//
// A run's rules, and why each one is here:
//
// 1. **One row is one (person, role, action).** A role is single or composite by its catalog
//    name; a person who needs three roles is three rows. Each row has exactly one outcome, so the
//    results file and the retry are per row.
// 2. **A blank action is ASSIGN.** A two-column file (userId, role) is an assign file; taking
//    access away is always spelled out (REVOKE / REMOVE). Anything else is `unknownAction` — a
//    typo is never read as either.
// 3. **Admin power is never moved by spreadsheet.** A protected role blocks the row whichever
//    way it points (the server's LAST_ADMIN guard stops the last holder only, not four of five).
// 4. **Everything that can refuse a row refuses it in the PREVIEW**: catalog, delegation scope,
//    the person's existence and current roles. The run only meets what the server alone can say.
// 5. **Assigns run before revokes.** A person moved from one role to another gains the new one
//    before losing the old; a run cut short never leaves anyone with less than intended.

import type { AuthzRoleLists, RoleCatalogEntry } from '@/core/models/authz-admin'
import type { UaEmployeeGridRow } from '@/core/models/ua-user'
import { parseCsv } from '@/core/util/csv-parse'
import { inScope } from './helpers'

// ----- columns -----------------------------------------------------------------

export type RoleChangeColumn = 'userId' | 'role' | 'action'

/** Header spellings each column answers to, compared lower-case, letters+digits only. */
const ALIASES: Record<RoleChangeColumn, string[]> = {
  userId: ['userid', 'employeeid', 'staffid', 'idnumber', 'id', 'employee', 'user'],
  role: ['role', 'rolename', 'compositerole'],
  action: ['action', 'operation', 'change'],
}

/** The columns a file cannot do without. Action may be absent — every row is then an assign. */
const REQUIRED: RoleChangeColumn[] = ['userId', 'role']

const headerKey = (h: string) => h.toLowerCase().replace(/[^a-z0-9]/g, '')

/** Ids and role names compare as the server does: trimmed, case-insensitive (the CI collation). */
const ci = (s: string) => s.trim().toUpperCase()

// ----- the plan ----------------------------------------------------------------

export type RoleAction = 'assign' | 'revoke'

const ACTIONS: Record<string, RoleAction> = {
  '': 'assign',
  assign: 'assign',
  add: 'assign',
  revoke: 'revoke',
  remove: 'revoke',
}

/** Why a row will not be sent (→ `roleChanges.issue.<key>`). */
export type RoleChangeIssue =
  | 'missingId'
  | 'missingRole'
  | 'unknownRole'
  | 'protectedRole'
  | 'unknownAction'
  | 'outOfScope'
  | 'duplicate'
  | 'contradiction'
  | 'notFound'
  | 'tooMany'
  | 'lookupFailed'

/** Why a valid row has nothing to do (→ `roleChanges.skip.<key>`). */
export type RoleChangeSkip = 'alreadyHolds' | 'notHeld'

/** Where a row ended up (→ `roleChanges.outcome.<key>`). */
export type RoleChangeOutcome =
  | 'ready' // valid, not yet sent
  | 'blocked' // failed validation — never sent
  | 'skipped' // nothing to do (already holds / does not hold) — never sent
  | 'done' // the server applied it
  | 'refused' // the server refused it, or the call failed — retryable
  | 'notAttempted' // the session expired before it was reached

export interface RoleChangeRow {
  /** 1-based line in the file, header included — what the admin looks up in Excel. */
  line: number
  userId: string
  /** The person's name from the people search; '' until checked. */
  displayName: string
  /** The role as written in the file. */
  roleInput: string
  /** The catalog's own spelling of the role, when it resolved; '' otherwise. */
  roleName: string
  /** The action as written ('' = none, read as assign). */
  actionInput: string
  /** The action, when it parsed; null for `unknownAction`. */
  action: RoleAction | null
  issues: RoleChangeIssue[]
  /** For `duplicate`: the line of the row that is kept. 0 otherwise. */
  duplicateOf: number
  skip: RoleChangeSkip | null
  outcome: RoleChangeOutcome
  /** The server's message for a refused row, or a lookup's for `lookupFailed`. */
  message: string
}

export type RoleChangeReadResult =
  | { ok: true; rows: RoleChangeRow[] }
  | { ok: false; error: 'empty' | 'missingColumns'; missing: RoleChangeColumn[] }

/**
 * Read a CSV into the validated plan, before any person is looked up. `catalog` is the live role
 * catalog (a role matches case-insensitively and is sent in the catalog's spelling); `lists` is the
 * actor's delegation scope, which blocks a row the server would refuse as out of scope.
 */
export function readRoleChangeFile(
  text: string,
  catalog: readonly RoleCatalogEntry[],
  lists: AuthzRoleLists,
): RoleChangeReadResult {
  const table = parseCsv(text)
  if (table.length < 2) return { ok: false, error: 'empty', missing: [] }

  const header = table[0].map(headerKey)
  const index = {} as Record<RoleChangeColumn, number>
  for (const col of Object.keys(ALIASES) as RoleChangeColumn[]) {
    index[col] = header.findIndex((h) => ALIASES[col].includes(h))
  }
  const missing = REQUIRED.filter((c) => index[c] < 0)
  if (missing.length > 0) return { ok: false, error: 'missingColumns', missing }

  const byName = new Map(catalog.map((r) => [ci(r.roleName), r]))
  const cellOf = (cells: string[], col: RoleChangeColumn) =>
    index[col] < 0 ? '' : (cells[index[col]] ?? '').trim()

  const rows: RoleChangeRow[] = table.slice(1).map((cells, i) => {
    // `="50385"` (how our own results file keeps an id as text) parses to `=50385`: an id never
    // starts with `=`, so a results file can be fixed up and uploaded again as is.
    const userId = cellOf(cells, 'userId').replace(/^=/, '').trim()
    const roleInput = cellOf(cells, 'role')
    const actionInput = cellOf(cells, 'action')
    const role = roleInput === '' ? undefined : byName.get(ci(roleInput))
    const action = ACTIONS[actionInput.toLowerCase()] ?? null

    const issues: RoleChangeIssue[] = []
    if (userId === '') issues.push('missingId')
    if (roleInput === '') issues.push('missingRole')
    else if (role === undefined) issues.push('unknownRole')
    if (action === null) issues.push('unknownAction')
    if (role?.isProtected) issues.push('protectedRole')
    else if (role && action) {
      const scope = action === 'assign' ? lists.assignableRoles : lists.revocableRoles
      if (!inScope(role.roleName, scope)) issues.push('outOfScope')
    }

    return {
      line: i + 2,
      userId,
      displayName: '',
      roleInput,
      roleName: role ? role.roleName : '',
      actionInput,
      action,
      issues,
      duplicateOf: 0,
      skip: null,
      outcome: 'ready',
      message: '',
    }
  })

  markRepeats(rows)
  for (const r of rows) if (r.issues.length > 0) r.outcome = 'blocked'
  return { ok: true, rows }
}

/**
 * The same (person, role) more than once. Both ways at once is a contradiction — which did the
 * sheet mean? — so every such row blocks. The same way twice is a duplicate: the first row is kept,
 * the later ones block naming it.
 */
function markRepeats(rows: RoleChangeRow[]) {
  const groups = new Map<string, RoleChangeRow[]>()
  for (const r of rows) {
    if (r.userId === '' || r.roleInput === '') continue
    const key = `${ci(r.userId)}\u0000${ci(r.roleName || r.roleInput)}`
    const group = groups.get(key)
    if (group) group.push(r)
    else groups.set(key, [r])
  }
  for (const group of groups.values()) {
    if (group.length < 2) continue
    const actions = new Set(group.flatMap((r) => (r.action ? [r.action] : [])))
    if (actions.size > 1) {
      for (const r of group) r.issues.push('contradiction')
      continue
    }
    const [first, ...rest] = group
    for (const r of rest) {
      r.issues.push('duplicate')
      r.duplicateOf = first.line
    }
  }
}

// ----- the person check --------------------------------------------------------

/** What the preview learned about one person. */
export type PersonCheck =
  | { status: 'found'; displayName: string; roles: string[] }
  | { status: 'notFound' }
  | { status: 'tooMany' }
  | { status: 'failed'; message: string }

/** The ready rows' people, once each (first spelling kept) — one check per person, not per row. */
export function peopleToCheck(rows: readonly RoleChangeRow[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const r of rows) {
    if (r.outcome !== 'ready' || seen.has(ci(r.userId))) continue
    seen.add(ci(r.userId))
    out.push(r.userId)
  }
  return out
}

export interface PersonLookups {
  /** One people search (contains-match on id or name, capped). */
  search: (term: string) => Promise<{ rows: readonly UaEmployeeGridRow[]; isCapped: boolean }>
  /** The person's directly-assigned role names. */
  assignedRoles: (userId: string) => Promise<string[]>
}

/**
 * Look one person up as Paste IDs does: the search is a contains-match, so only the row whose id
 * EQUALS this one counts (`1234` never resolves to `12345`); a capped search without that row cannot
 * be told apart from its neighbours. A found person's current roles are read for the skip rules.
 * Errors propagate — the caller decides whether one is a session end or a row's `lookupFailed`.
 */
export async function checkPerson(userId: string, lookups: PersonLookups): Promise<PersonCheck> {
  const { rows, isCapped } = await lookups.search(userId)
  const match = rows.find((r) => ci(r.employeeId) === ci(userId))
  if (!match) return isCapped ? { status: 'tooMany' } : { status: 'notFound' }
  const roles = await lookups.assignedRoles(match.employeeId)
  return { status: 'found', displayName: match.displayName, roles }
}

/**
 * Fold the person checks into the plan: an unknown person blocks, a found one gets its name, and a
 * change that is already true (assign of a held role, revoke of an unheld one) is skipped — never
 * sent, so the audit trail carries no no-op assigns.
 */
export function applyChecks(rows: RoleChangeRow[], checks: ReadonlyMap<string, PersonCheck>): RoleChangeRow[] {
  return rows.map((r) => {
    if (r.outcome !== 'ready') return r
    const check = checks.get(ci(r.userId))
    if (!check) return r
    if (check.status === 'notFound') return { ...r, issues: [...r.issues, 'notFound'], outcome: 'blocked' }
    if (check.status === 'tooMany') return { ...r, issues: [...r.issues, 'tooMany'], outcome: 'blocked' }
    if (check.status === 'failed')
      return { ...r, issues: [...r.issues, 'lookupFailed'], outcome: 'blocked', message: check.message }

    const holds = check.roles.some((h) => ci(h) === ci(r.roleName))
    const skip: RoleChangeSkip | null =
      r.action === 'assign' && holds ? 'alreadyHolds' : r.action === 'revoke' && !holds ? 'notHeld' : null
    return { ...r, displayName: check.displayName, skip, outcome: skip ? 'skipped' : 'ready' }
  })
}

/** A key for `applyChecks`' map, so the dialog builds it the way the plan reads it. */
export const personKey = ci

// ----- the run -----------------------------------------------------------------

/** The indexes to send, for `outcome`: every assign, then every revoke, each in file order. */
export function runOrder(rows: readonly RoleChangeRow[], outcome: RoleChangeOutcome = 'ready'): number[] {
  const pick = (a: RoleAction) => rows.flatMap((r, i) => (r.outcome === outcome && r.action === a ? [i] : []))
  return [...pick('assign'), ...pick('revoke')]
}

/** How many rows sit in each outcome — the dialog's summary line. */
export function tally(rows: readonly RoleChangeRow[]): Record<RoleChangeOutcome, number> {
  const out: Record<RoleChangeOutcome, number> = {
    ready: 0,
    blocked: 0,
    skipped: 0,
    done: 0,
    refused: 0,
    notAttempted: 0,
  }
  for (const r of rows) out[r.outcome]++
  return out
}

/** The ready rows split by action — the Run button's two counts and the revoke tick box. */
export function readyCounts(rows: readonly RoleChangeRow[]): { assign: number; revoke: number } {
  let assign = 0
  let revoke = 0
  for (const r of rows) {
    if (r.outcome !== 'ready') continue
    if (r.action === 'assign') assign++
    else if (r.action === 'revoke') revoke++
  }
  return { assign, revoke }
}

// ----- the results file --------------------------------------------------------

/** Anything that can resolve an `authz-admin` key to its label — in the app, `t`. */
export type LabelResolver = (key: string, options?: Record<string, unknown>) => string

function escape(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
}

/** Free text must not execute when the file is opened in Excel. */
function freeText(value: string): string {
  return escape(/^[=+\-@]/.test(value) ? `'${value}` : value)
}

/** `="50385"` keeps a numeric id as text in Excel. */
function idText(value: string): string {
  return value === '' ? '' : escape(`="${value.replace(/"/g, '""')}"`)
}

/** A row's reasons in words: its issues, its skip, or the server's message. */
export function rowNote(r: RoleChangeRow, t: LabelResolver): string {
  if (r.outcome === 'blocked') {
    const issues = r.issues.map((k) => t(`roleChanges.issue.${k}`, { line: r.duplicateOf }))
    return [...issues, ...(r.message ? [r.message] : [])].join('; ')
  }
  if (r.outcome === 'skipped' && r.skip) return t(`roleChanges.skip.${r.skip}`)
  return r.message
}

/**
 * The run's record: line, the file's three columns back (the action as it was read), the name the
 * preview found, the outcome and its reason. Every row is written — a blocked or skipped row's reason
 * is what the admin fixes the sheet from.
 */
export function buildResultsCsv(rows: readonly RoleChangeRow[], t: LabelResolver): string {
  const header = ['line', 'userId', 'name', 'role', 'action', 'outcome', 'message'].map((k) =>
    freeText(t(`roleChanges.csv.${k}`)),
  )
  const lines = rows.map((r) =>
    [
      String(r.line),
      idText(r.userId),
      freeText(r.displayName),
      freeText(r.roleName || r.roleInput),
      freeText(r.action ? t(`roleChanges.action.${r.action}`) : r.actionInput),
      escape(t(`roleChanges.outcome.${r.outcome}`)),
      freeText(rowNote(r, t)),
    ].join(','),
  )
  return '﻿' + ['sep=,', header.join(','), ...lines].join('\r\n') + '\r\n'
}

/** `authz-role-changes-YYYY-MM-DD.csv`; `now` is a parameter to stay pure. */
export function resultsFileName(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `authz-role-changes-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.csv`
}

/** A template the admin can fill in: the three columns and one example of each action. */
export function templateCsv(): string {
  return '﻿' + ['sep=,', 'userId,role,action', '50385,CASHIER,ASSIGN', '50385,OLD_ROLE,REVOKE'].join('\r\n') + '\r\n'
}
