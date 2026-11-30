// Bulk role changes' pure half. The regression risk is silent and one-directional: a rule that stops
// firing turns a row that should block in the preview into an access change nobody meant — a typo'd
// action read as a revoke, a protected role moved by spreadsheet, a role swap that strips first.
import { describe, expect, it } from 'vitest'
import en from '@/locales/en/authz-admin.json'
import type { AuthzRoleLists, RoleCatalogEntry } from '@/core/models/authz-admin'
import type { UaEmployeeGridRow } from '@/core/models/ua-user'
import {
  applyChecks,
  buildResultsCsv,
  checkPerson,
  peopleToCheck,
  personKey,
  readRoleChangeFile,
  readyCounts,
  runOrder,
  tally,
  type PersonCheck,
  type RoleChangeRow,
} from './role-changes'

const t = (key: string, options?: Record<string, unknown>): string => {
  const hit = key.split('.').reduce<unknown>((node, part) => {
    return node !== null && typeof node === 'object' ? (node as Record<string, unknown>)[part] : undefined
  }, en)
  if (typeof hit !== 'string') return key
  return hit.replace(/\{\{(\w+)\}\}/g, (_, k: string) => String(options?.[k] ?? ''))
}

const role = (roleName: string, opts: Partial<RoleCatalogEntry> = {}): RoleCatalogEntry => ({
  roleName,
  description: '',
  isComposite: false,
  directHolderCount: 0,
  isProtected: false,
  ...opts,
})
const CATALOG = [
  role('CASHIER'),
  role('PHARMACIST'),
  role('STORE_SUPERVISOR', { isComposite: true }),
  role('AUTHZ_ADMIN', { isProtected: true }),
]
const FULL: AuthzRoleLists = { assignableRoles: ['*'], revocableRoles: ['*'] }

function plan(text: string, lists: AuthzRoleLists = FULL): RoleChangeRow[] {
  const read = readRoleChangeFile(text, CATALOG, lists)
  if (!read.ok) throw new Error(`unexpected read error ${read.error}`)
  return read.rows
}

const person = (employeeId: string, displayName = `Name ${employeeId}`): UaEmployeeGridRow => ({
  employeeId,
  displayName,
  phone: '',
  phoneClass: 'missing',
  email: '',
  deliveryChannel: 'sms',
  isActive: true,
  isSeeded: true,
  credentialState: 'active',
  isTotpEnrolled: false,
  lastLoginAt: null,
})

describe('readRoleChangeFile — columns', () => {
  it('matches headers by name, in any order, and treats a missing Action column as all-assign', () => {
    const rows = plan('Role Name,Employee ID\r\ncashier,50385\r\nstore_supervisor,50386')
    expect(rows.map((r) => [r.line, r.userId, r.roleName, r.action, r.outcome])).toEqual([
      [2, '50385', 'CASHIER', 'assign', 'ready'],
      [3, '50386', 'STORE_SUPERVISOR', 'assign', 'ready'],
    ])
  })

  it('refuses a file without the user or role column, and an empty file', () => {
    expect(readRoleChangeFile('userId,action\r\n1,ASSIGN', CATALOG, FULL)).toEqual({
      ok: false,
      error: 'missingColumns',
      missing: ['role'],
    })
    expect(readRoleChangeFile('userId,role', CATALOG, FULL)).toMatchObject({ ok: false, error: 'empty' })
  })

  it('reads back an id our own results file wrote as ="…" text', () => {
    expect(plan('userId,role\r\n="50385",CASHIER')[0].userId).toBe('50385')
  })
})

describe('readRoleChangeFile — actions', () => {
  it('blank / ASSIGN / add read as assign; REVOKE / remove as revoke; anything else blocks', () => {
    const rows = plan(
      'userId,role,action\r\n1,CASHIER,\r\n2,CASHIER,ASSIGN\r\n3,CASHIER,add\r\n4,CASHIER,REVOKE\r\n5,CASHIER,Remove\r\n6,CASHIER,revok',
    )
    expect(rows.map((r) => r.action)).toEqual(['assign', 'assign', 'assign', 'revoke', 'revoke', null])
    expect(rows[5]).toMatchObject({ outcome: 'blocked', issues: ['unknownAction'] })
  })
})

describe('readRoleChangeFile — roles and scope', () => {
  it('blocks a missing or unknown role', () => {
    const rows = plan('userId,role\r\n1,\r\n2,NOPE')
    expect(rows[0].issues).toEqual(['missingRole'])
    expect(rows[1].issues).toEqual(['unknownRole'])
  })

  it('blocks a protected role whichever way it points, and never sends its name', () => {
    const rows = plan('userId,role,action\r\n1,authz_admin,ASSIGN\r\n2,AUTHZ_ADMIN,REVOKE')
    for (const r of rows) expect(r).toMatchObject({ outcome: 'blocked', issues: ['protectedRole'] })
  })

  it('blocks a role outside the actor delegation scope, per action', () => {
    const lists: AuthzRoleLists = { assignableRoles: ['CASHIER'], revocableRoles: ['PHARMACIST'] }
    const rows = plan(
      'userId,role,action\r\n1,CASHIER,ASSIGN\r\n2,CASHIER,REVOKE\r\n3,PHARMACIST,ASSIGN\r\n4,PHARMACIST,REVOKE',
      lists,
    )
    expect(rows.map((r) => r.outcome)).toEqual(['ready', 'blocked', 'blocked', 'ready'])
    expect(rows[1].issues).toEqual(['outOfScope'])
  })
})

describe('readRoleChangeFile — repeats', () => {
  it('keeps the first of a duplicate (case-insensitive) and blocks the rest naming its line', () => {
    const rows = plan('userId,role\r\nab12,CASHIER\r\nAB12,cashier\r\nab12,PHARMACIST')
    expect(rows.map((r) => r.outcome)).toEqual(['ready', 'blocked', 'ready'])
    expect(rows[1]).toMatchObject({ issues: ['duplicate'], duplicateOf: 2 })
    expect(t('roleChanges.issue.duplicate', { line: rows[1].duplicateOf })).toContain('2')
  })

  it('blocks every row of an assign + revoke of the same pair', () => {
    const rows = plan('userId,role,action\r\n1,CASHIER,ASSIGN\r\n1,CASHIER,REVOKE\r\n1,CASHIER,')
    for (const r of rows) expect(r.issues).toContain('contradiction')
  })
})

describe('the person check', () => {
  it('resolves only the exact id from a contains-match search', async () => {
    const lookups = {
      search: async () => ({ rows: [person('12345'), person('1234', 'Exact')], isCapped: false }),
      assignedRoles: async () => ['CASHIER'],
    }
    expect(await checkPerson('1234', lookups)).toEqual({ status: 'found', displayName: 'Exact', roles: ['CASHIER'] })
    expect(await checkPerson('123', lookups)).toEqual({ status: 'notFound' })
    expect(await checkPerson('123', { ...lookups, search: async () => ({ rows: [person('1234')], isCapped: true }) })).toEqual({
      status: 'tooMany',
    })
  })

  it('checks each person once, whatever the spelling', () => {
    const rows = plan('userId,role\r\nab12,CASHIER\r\nAB12,PHARMACIST\r\ncd34,CASHIER\r\n,CASHIER')
    expect(peopleToCheck(rows)).toEqual(['ab12', 'cd34'])
  })

  it('skips a change that is already true, blocks an unknown person, and names the found', () => {
    const rows = plan(
      'userId,role,action\r\n1,CASHIER,ASSIGN\r\n1,PHARMACIST,ASSIGN\r\n1,STORE_SUPERVISOR,REVOKE\r\n1,store_supervisor_x,\r\n2,CASHIER,REVOKE\r\n3,CASHIER,\r\n4,CASHIER,',
    )
    const checks = new Map<string, PersonCheck>([
      [personKey('1'), { status: 'found', displayName: 'Huda', roles: ['cashier'] }],
      [personKey('2'), { status: 'found', displayName: 'Omar', roles: ['CASHIER'] }],
      [personKey('3'), { status: 'notFound' }],
      [personKey('4'), { status: 'failed', message: 'boom' }],
    ])
    const out = applyChecks(rows, checks)
    expect(out.map((r) => [r.outcome, r.skip])).toEqual([
      ['skipped', 'alreadyHolds'],
      ['ready', null],
      ['skipped', 'notHeld'],
      ['blocked', null], // unknown role — stays blocked from the read
      ['ready', null],
      ['blocked', null],
      ['blocked', null],
    ])
    expect(out[1].displayName).toBe('Huda')
    expect(out[5].issues).toEqual(['notFound'])
    expect(out[6]).toMatchObject({ issues: ['lookupFailed'], message: 'boom' })
  })
})

describe('the run', () => {
  it('sends every assign before any revoke, each in file order', () => {
    const rows = plan('userId,role,action\r\n1,CASHIER,REVOKE\r\n1,PHARMACIST,\r\n2,CASHIER,REVOKE\r\n2,PHARMACIST,ADD')
    expect(runOrder(rows)).toEqual([1, 3, 0, 2])
    expect(readyCounts(rows)).toEqual({ assign: 2, revoke: 2 })
  })

  it('retries only the refused rows, in the same order', () => {
    const rows = plan('userId,role,action\r\n1,CASHIER,REVOKE\r\n1,PHARMACIST,\r\n2,PHARMACIST,')
    rows[0].outcome = 'refused'
    rows[1].outcome = 'done'
    rows[2].outcome = 'refused'
    expect(runOrder(rows, 'refused')).toEqual([2, 0])
    expect(tally(rows)).toMatchObject({ refused: 2, done: 1 })
  })
})

describe('buildResultsCsv', () => {
  it('writes every row with its reason, ids as text, and formula-looking text defused', () => {
    const rows = plan('userId,role,action\r\n50385,CASHIER,\r\n50385,NOPE,\r\n=cmd,CASHIER,ASSIGN')
    rows[0] = { ...rows[0], outcome: 'refused', message: '=HYPERLINK("x")', displayName: 'Huda' }
    const csv = buildResultsCsv(rows, t)
    const lines = csv.split('\r\n')
    expect(lines[0]).toBe('﻿sep=,')
    expect(lines[2]).toContain('"=""50385"""')
    expect(lines[2]).toContain(`"'=HYPERLINK(""x"")"`)
    expect(lines[3]).toContain(t('roleChanges.issue.unknownRole'))
  })
})
