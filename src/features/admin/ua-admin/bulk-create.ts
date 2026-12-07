// Bulk create (identities from a CSV, by email or by mobile) — the pure half. Text in, a plan
// out; the dialog owns the network. Nothing here knows about `t`, the DOM or the
// api: every classification is a KEY (`bulk.issue.<key>`, `bulk.outcome.<key>`)
// the dialog resolves.
//
// The shape of a run, and why each rule is here:
//
// 1. **Headers are matched by name, not position.** The source sheet is whatever
//    the contractor's vendor sent (`ID Number, Full Name, Email Address, ROLE`),
//    so a handful of aliases per column beats making someone rearrange it.
// 2. **Every row is email-channel, active, no phone.** External people have no
//    number on file, and the server has no cross-channel fallback — an sms row
//    with a blank phone could never activate. So the address is mandatory and
//    checked with the server's own `UaEmailFormat` rule before anything is sent.
// 3. **Admin power is never granted by spreadsheet.** A protected role in the
//    file blocks the row; it is assigned by hand on the Authz screen or not at all.
// 4. **An id that already exists is skipped, never written.** The create door is
//    an UPSERT — it would rename a real employee and blank their phone. That check
//    is a server read, so it happens in the dialog; this module only carries the
//    outcome.
// 5. **A file with a Mobile column and no Email column is a MOBILE file** (oms 1053).
//    Those are staff, most of whom already have an identity, so rule 4 bends:
//    an existing person is never upserted from the file's name, but they get the
//    file's role, and a missing / `00000…` placeholder number on file is filled
//    from the file (the only way an SMS identity can activate). A real number on
//    file is never overwritten — a difference is reported, not written. A new id
//    is created active on the `sms` channel with the file's mobile.

import type { RoleCatalogEntry } from '@/core/models/authz-admin'
import type { UaEmployeeInput } from '@/core/models/ua-user'
import { parseCsv } from '@/core/util/csv-parse'

// ----- CSV reading -------------------------------------------------------------

// The reader graduated to core (Authz bulk role changes is its second consumer); re-exported so
// this module's callers and tests keep one import.
export { parseCsv }

// ----- columns -----------------------------------------------------------------

export type BulkColumn = 'employeeId' | 'name' | 'email' | 'mobile' | 'role'

/** Email file (External identities, the original door) or mobile file (staff, SMS). */
export type BulkMode = 'email' | 'mobile'

/** What a refused header row lacks; `contact` = neither an Email nor a Mobile column. */
export type MissingColumn = BulkColumn | 'contact'

/** Header spellings each column answers to, compared lower-case, letters+digits only. */
const ALIASES: Record<BulkColumn, string[]> = {
  employeeId: ['employeeid', 'idnumber', 'id', 'staffid', 'userid', 'employee', 'customerid', 'empid', 'employeeno'],
  name: ['fullname', 'name', 'displayname', 'customername', 'employeename'],
  email: ['emailaddress', 'email', 'mail'],
  mobile: ['mobile', 'mobileno', 'mobilenumber', 'phone', 'phoneno', 'phonenumber', 'mobilephone', 'msisdn'],
  role: ['role', 'rolename'],
}

/** The columns a file cannot do without, beside its contact column. Role may be absent — the row then gets none. */
const REQUIRED: BulkColumn[] = ['employeeId', 'name']

const headerKey = (h: string) => h.toLowerCase().replace(/[^a-z0-9]/g, '')

// ----- the plan ----------------------------------------------------------------

/** Why a row will not be sent (→ `bulk.issue.<key>`). */
export type BulkIssue =
  | 'missingId'
  | 'missingName'
  | 'missingEmail'
  | 'badEmail'
  | 'missingMobile'
  | 'badMobile'
  | 'duplicateId'
  | 'unknownRole'
  | 'protectedRole'

/** Where a row ended up (→ `bulk.outcome.<key>`). */
export type BulkOutcome =
  | 'ready' // valid, not yet sent
  | 'blocked' // failed validation — never sent
  | 'exists' // id already an identity — skipped, never written
  | 'created' // identity created and role assigned (or no role asked for)
  | 'roleFailed' // identity created, role NOT assigned — retryable
  | 'failed' // identity not created (or, mobile file, its number not filled)
  // mobile file only:
  | 'update' // existing identity with something to do — fill its number and/or assign the role
  | 'unchanged' // existing identity with nothing to do
  | 'updated' // existing identity: number filled and/or role assigned

/** Not a refusal — a fact the admin should see beside a row (→ `bulk.warning.<key>`). Mobile file only. */
export type BulkWarning =
  | 'fillsPhone' // no usable number on file — the file's mobile is written
  | 'phoneDiffers' // a real, different number on file — kept, not overwritten
  | 'roleHeld' // already holds the role — not assigned again
  | 'disabled' // the identity is disabled — the role lands but they cannot sign in
export interface BulkRow {
  /** 1-based line in the file, header included — what the admin looks up in Excel. */
  line: number
  employeeId: string
  displayName: string
  email: string
  /** Mobile file: the number as `05XXXXXXXX` when it read as a Saudi mobile, else as written. Email file: ''. */
  mobile: string
  /** The role as written in the file ('' = none asked for). */
  roleInput: string
  /** The catalog's own spelling of the role, when it resolved; '' otherwise. */
  roleName: string
  issues: BulkIssue[]
  warnings: BulkWarning[]
  outcome: BulkOutcome
  /** The identity existed before the run (set by the check) — decides `created` vs `updated`. */
  existed: boolean
  /** Assign `roleName` when the row is sent. False for no role, and for a role the person already holds. */
  assignRole: boolean
  /** Mobile file, existing identity with no usable number: write the file's mobile. */
  fillPhone: boolean
  /** Mobile file, existing identity: what is on file — sent back unchanged when the number is filled. */
  phoneOnFile: string
  nameOnFile: string
  activeOnFile: boolean
  /** The server's message for a failed/roleFailed row. */
  message: string
}

export type BulkReadResult =
  | { ok: true; mode: BulkMode; rows: BulkRow[] }
  | { ok: false; error: 'empty' | 'missingColumns'; missing: MissingColumn[] }

const ARABIC_DIGITS = /[\u0660-\u0669\u06F0-\u06F9]/g

/**
 * A Saudi mobile as the identities hold it, `05XXXXXXXX`, or null. Takes what a
 * sheet carries: `05…`, `5…` (Excel dropped the zero), `9665…`, `+9665…`,
 * `009665…`, with spaces, dashes or brackets, in Arabic-Indic digits too.
 */
export function normalizeSaudiMobile(raw: string): string | null {
  let s = raw
    .trim()
    .replace(ARABIC_DIGITS, (d) => String(d.charCodeAt(0) & 0xf))
    .replace(/[\s\-().]/g, '')
  if (s.startsWith('+966')) s = '0' + s.slice(4)
  else if (s.startsWith('00966')) s = '0' + s.slice(5)
  else if (s.startsWith('966') && s.length === 12) s = '0' + s.slice(3)
  else if (/^5\d{8}$/.test(s)) s = '0' + s
  return /^05\d{8}$/.test(s) ? s : null
}

/**
 * Mirror of the server's `UaEmailFormat.IsWellFormed` — printable ASCII, one `@`,
 * no leading/trailing/double dot in the local part, a dotted host of letter/digit/
 * hyphen labels, and a letters-only (or `xn--`) TLD of two or more. It must never
 * be looser than the server: a row this passes and the server refuses is a
 * `failed` row mid-run instead of a `blocked` one in the preview.
 */
export function isWellFormedEmail(raw: string): boolean {
  const s = raw.trim()
  if (s.length === 0 || s.length > 256 || !/^[\x21-\x7e]+$/.test(s)) return false
  const at = s.indexOf('@')
  if (at <= 0 || at !== s.lastIndexOf('@') || at === s.length - 1) return false
  const local = s.slice(0, at)
  if (local.startsWith('.') || local.endsWith('.') || local.includes('..')) return false
  const labels = s.slice(at + 1).split('.')
  if (labels.length < 2) return false
  if (!labels.every((l) => /^[A-Za-z0-9-]+$/.test(l) && !l.startsWith('-') && !l.endsWith('-'))) return false
  const tld = labels[labels.length - 1]
  return tld.length >= 2 && (/^[A-Za-z]+$/.test(tld) || /^xn--/i.test(tld))
}

/**
 * Read a CSV into the validated plan. `roles` is the live catalog: a role is
 * matched case-insensitively and sent in the catalog's spelling.
 */
export function readBulkFile(text: string, roles: RoleCatalogEntry[]): BulkReadResult {
  const table = parseCsv(text)
  if (table.length < 2) return { ok: false, error: 'empty', missing: [] }

  const header = table[0].map(headerKey)
  const index = {} as Record<BulkColumn, number>
  for (const col of Object.keys(ALIASES) as BulkColumn[]) {
    index[col] = header.findIndex((h) => ALIASES[col].includes(h))
  }
  // Email wins when both are present: that file is the original door, unchanged.
  const mode: BulkMode | null = index.email >= 0 ? 'email' : index.mobile >= 0 ? 'mobile' : null
  const missing: MissingColumn[] = REQUIRED.filter((c) => index[c] < 0)
  if (mode === null) missing.push('contact')
  if (missing.length > 0 || mode === null) return { ok: false, error: 'missingColumns', missing }

  const byName = new Map(roles.map((r) => [r.roleName.toLowerCase(), r]))
  const cellOf = (cells: string[], col: BulkColumn) => (index[col] < 0 ? '' : (cells[index[col]] ?? '').trim())

  const rows: BulkRow[] = table.slice(1).map((cells, i) => {
    const employeeId = cellOf(cells, 'employeeId')
    const displayName = cellOf(cells, 'name')
    const email = mode === 'email' ? cellOf(cells, 'email') : ''
    const mobileInput = mode === 'mobile' ? cellOf(cells, 'mobile') : ''
    const mobile = mobileInput === '' ? '' : (normalizeSaudiMobile(mobileInput) ?? mobileInput)
    const roleInput = cellOf(cells, 'role')
    const role = roleInput === '' ? undefined : byName.get(roleInput.toLowerCase())

    const issues: BulkIssue[] = []
    if (employeeId === '') issues.push('missingId')
    if (displayName === '') issues.push('missingName')
    if (mode === 'email') {
      if (email === '') issues.push('missingEmail')
      else if (!isWellFormedEmail(email)) issues.push('badEmail')
    } else {
      if (mobileInput === '') issues.push('missingMobile')
      else if (normalizeSaudiMobile(mobileInput) === null) issues.push('badMobile')
    }
    if (roleInput !== '' && role === undefined) issues.push('unknownRole')
    if (role?.isProtected) issues.push('protectedRole')

    const roleName = role && !role.isProtected ? role.roleName : ''
    return {
      line: i + 2,
      employeeId,
      displayName,
      email,
      mobile,
      roleInput,
      roleName,
      issues,
      warnings: [],
      outcome: 'ready',
      message: '',
      existed: false,
      assignRole: roleName !== '',
      fillPhone: false,
      phoneOnFile: '',
      nameOnFile: '',
      activeOnFile: false,
    }
  })

  // An id twice in one file is ambiguous — which name wins? Both copies block.
  const counts = new Map<string, number>()
  for (const r of rows) if (r.employeeId !== '') counts.set(r.employeeId, (counts.get(r.employeeId) ?? 0) + 1)
  for (const r of rows) if ((counts.get(r.employeeId) ?? 0) > 1) r.issues.push('duplicateId')

  for (const r of rows) if (r.issues.length > 0) r.outcome = 'blocked'
  return { ok: true, mode, rows }
}

// ----- the check against existing identities -------------------------------------

/** The part of the identity status the plan reads (`UaEmployeeStatusResult`). */
export interface OnFile {
  displayName: string
  phone: string
  /** `UaPhoneClasses`: missing | placeholder | usable. */
  phoneClass: string
  isActive: boolean
}

/**
 * A ready row whose id already has an identity. Email file: skipped, never
 * written (rule 4). Mobile file: rule 5 — `heldRoles` is the person's direct
 * roles, or null when they could not be read (the assign is then attempted).
 */
export function planExisting(row: BulkRow, mode: BulkMode, onFile: OnFile, heldRoles: string[] | null): BulkRow {
  if (mode === 'email') return { ...row, existed: true, outcome: 'exists' }

  const warnings: BulkWarning[] = []
  const fillPhone = onFile.phoneClass !== 'usable'
  if (fillPhone) warnings.push('fillsPhone')
  else if ((normalizeSaudiMobile(onFile.phone) ?? onFile.phone.trim()) !== row.mobile) warnings.push('phoneDiffers')

  const held =
    row.roleName !== '' && (heldRoles ?? []).some((r) => r.toLowerCase() === row.roleName.toLowerCase())
  if (held) warnings.push('roleHeld')
  if (!onFile.isActive) warnings.push('disabled')

  const assignRole = row.roleName !== '' && !held
  return {
    ...row,
    existed: true,
    warnings,
    fillPhone,
    assignRole,
    phoneOnFile: onFile.phone,
    nameOnFile: onFile.displayName,
    activeOnFile: onFile.isActive,
    outcome: fillPhone || assignRole ? 'update' : 'unchanged',
  }
}

// ----- what is sent ----------------------------------------------------------------

/** The upsert body that creates a NEW identity from a ready row. */
export function createInput(row: BulkRow, mode: BulkMode): UaEmployeeInput {
  return mode === 'email'
    ? // External people have no number on file — email is their only channel,
      // chosen deliberately so the server does not read a blank as sms.
      { employeeId: row.employeeId, displayName: row.displayName, phone: '', email: row.email, deliveryChannel: 'email', isActive: true }
    : { employeeId: row.employeeId, displayName: row.displayName, phone: row.mobile, deliveryChannel: 'sms', isActive: true }
}

/**
 * The upsert body that fills an existing person's missing number. Everything
 * else goes back as it is on file: the name on file (never the sheet's), the
 * active flag on file (the server never resurrects a disabled person anyway), and
 * no email or channel at all — absent means "leave alone" on that door.
 */
export function fillPhoneInput(row: BulkRow): UaEmployeeInput {
  return { employeeId: row.employeeId, displayName: row.nameOnFile, phone: row.mobile, isActive: row.activeOnFile }
}

/** Rows the run sends: new identities and existing ones with something to do. */
export const isSendable = (r: BulkRow) => r.outcome === 'ready' || r.outcome === 'update'

/** How many rows sit in each outcome — the dialog's summary line. */
export function tally(rows: BulkRow[]): Record<BulkOutcome, number> {
  const out: Record<BulkOutcome, number> = {
    ready: 0,
    blocked: 0,
    exists: 0,
    created: 0,
    roleFailed: 0,
    failed: 0,
    update: 0,
    unchanged: 0,
    updated: 0,
  }
  for (const r of rows) out[r.outcome]++
  return out
}

// ----- the results file --------------------------------------------------------

/** Anything that can resolve an `ua-admin` key to its label — in the app, `t`. */
export type LabelResolver = (key: string) => string

function escape(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
}

/** Free text must not execute when the file is opened in Excel. */
function freeText(value: string): string {
  return escape(/^[=+\-@]/.test(value) ? `'${value}` : value)
}

/** `="50385"` keeps a numeric id as text in Excel (see csv.ts). */
function idText(value: string): string {
  return value === '' ? '' : escape(`="${value.replace(/"/g, '""')}"`)
}

/** A row's Message: its issues when blocked, else the server's message and its warnings. */
export function rowMessage(r: BulkRow, t: LabelResolver): string {
  if (r.outcome === 'blocked') return r.issues.map((k) => t(`bulk.issue.${k}`)).join('; ')
  return [r.message, ...r.warnings.map((k) => t(`bulk.warning.${k}`))].filter((m) => m !== '').join('; ')
}

/**
 * The run's record: the file's columns back, plus Outcome and Message. It is
 * the only record of who was brought in — nothing on an External identity marks
 * it as one — so a blocked row's message names its issues rather than going blank.
 * A mobile file's record also carries the number that was on file.
 */
export function buildResultsCsv(rows: BulkRow[], t: LabelResolver, mode: BulkMode = 'email'): string {
  const keys =
    mode === 'email'
      ? ['employeeId', 'name', 'email', 'role', 'outcome', 'message']
      : ['employeeId', 'name', 'mobile', 'mobileOnFile', 'role', 'outcome', 'message']
  const header = keys.map((k) => freeText(t(`bulk.csv.${k}`)))
  const lines = rows.map((r) =>
    [
      idText(r.employeeId),
      freeText(r.displayName),
      ...(mode === 'email' ? [freeText(r.email)] : [idText(r.mobile), idText(r.phoneOnFile)]),
      freeText(r.roleName || r.roleInput),
      escape(t(`bulk.outcome.${r.outcome}`)),
      freeText(rowMessage(r, t)),
    ].join(','),
  )
  return '\uFEFF' + ['sep=,', header.join(','), ...lines].join('\r\n') + '\r\n'
}

/** `ua-external-identities-YYYY-MM-DD.csv` / `ua-mobile-identities-…`; `now` is a parameter to stay pure. */
export function resultsFileName(now: Date, mode: BulkMode = 'email'): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  const stem = mode === 'email' ? 'ua-external-identities' : 'ua-mobile-identities'
  return `${stem}-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.csv`
}
