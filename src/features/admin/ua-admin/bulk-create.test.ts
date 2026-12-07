// Bulk create's pure half: reading the vendor's sheet into a plan. The regression
// risk here is silent — a header alias that stops matching, or an email rule
// looser than the server's, turns into rows that fail mid-run instead of being
// blocked in the preview.
import { describe, expect, it } from 'vitest'
import en from '@/locales/en/ua-admin.json'
import type { RoleCatalogEntry } from '@/core/models/authz-admin'
import {
  buildResultsCsv,
  createInput,
  fillPhoneInput,
  isSendable,
  isWellFormedEmail,
  normalizeSaudiMobile,
  parseCsv,
  planExisting,
  readBulkFile,
  resultsFileName,
  tally,
  type BulkRow,
  type OnFile,
} from './bulk-create'

const t = (key: string): string => {
  const hit = key.split('.').reduce<unknown>((node, part) => {
    return node !== null && typeof node === 'object' ? (node as Record<string, unknown>)[part] : undefined
  }, en)
  return typeof hit === 'string' ? hit : key
}

const role = (roleName: string, isProtected = false): RoleCatalogEntry => ({
  roleName,
  description: '',
  isComposite: false,
  directHolderCount: 0,
  isProtected,
})
const ROLES = [role('CALL_CENTER_AGENT'), role('AUTHZ_ADMIN', true)]

const VENDOR_HEADER = 'ID Number,Full Name,Email Address,ROLE'

describe('parseCsv', () => {
  it('handles a BOM, CRLF, quoted commas, doubled quotes and blank lines', () => {
    const text = '﻿a,b\r\n"x, y","say ""hi"""\r\n\r\n1,2\n'
    expect(parseCsv(text)).toEqual([
      ['a', 'b'],
      ['x, y', 'say "hi"'],
      ['1', '2'],
    ])
  })

  it("drops Excel's sep= hint line", () => {
    expect(parseCsv('sep=,\r\nh1,h2\r\nv1,v2')).toEqual([
      ['h1', 'h2'],
      ['v1', 'v2'],
    ])
  })

  it('keeps a line break inside a quoted cell in one row', () => {
    expect(parseCsv('a\n"one\ntwo"')).toEqual([['a'], ['one\ntwo']])
  })
})

describe('isWellFormedEmail — mirrors UaEmailFormat', () => {
  it.each(['ramdanemad716@gmail.com', 'a.b-c@sub.example.co', 'x@xn--mgbh0fb.xn--kgbechtv'])('accepts %s', (e) =>
    expect(isWellFormedEmail(e)).toBe(true),
  )
  it.each([
    '',
    'no-at.example.com',
    'two@@example.com',
    'a@b@example.com',
    '.lead@example.com',
    'trail.@example.com',
    'dou..ble@example.com',
    'user@localhost',
    'user@example.c',
    'user@example.c0m',
    'user@-bad.com',
    'user@exa_mple.com',
    'sp ace@example.com',
    'عربي@example.com',
  ])('refuses %j', (e) => expect(isWellFormedEmail(e)).toBe(false))
})

describe('readBulkFile', () => {
  it("reads the vendor's own headers and resolves the role to the catalog spelling", () => {
    const read = readBulkFile(`${VENDOR_HEADER}\n50385,Emad Ramadan,ramdanemad716@gmail.com,call_center_agent`, ROLES)
    expect(read.ok).toBe(true)
    if (!read.ok) return
    expect(read.mode).toBe('email')
    expect(read.rows).toEqual([
      {
        line: 2,
        employeeId: '50385',
        displayName: 'Emad Ramadan',
        email: 'ramdanemad716@gmail.com',
        mobile: '',
        roleInput: 'call_center_agent',
        roleName: 'CALL_CENTER_AGENT',
        issues: [],
        warnings: [],
        outcome: 'ready',
        message: '',
        existed: false,
        assignRole: true,
        fillPhone: false,
        phoneOnFile: '',
        nameOnFile: '',
        activeOnFile: false,
      },
    ])
  })

  it('matches headers regardless of order, case and punctuation', () => {
    const read = readBulkFile('e-mail,ROLE NAME,Display Name,Employee Id\nx@y.com,,Name,7', ROLES)
    expect(read.ok && read.rows[0]).toMatchObject({ employeeId: '7', displayName: 'Name', email: 'x@y.com' })
  })

  it('names the missing required columns; Role is optional', () => {
    expect(readBulkFile('ID Number,ROLE\n1,X', ROLES)).toEqual({
      ok: false,
      error: 'missingColumns',
      missing: ['name', 'contact'],
    })
    const noRole = readBulkFile('ID Number,Full Name,Email Address\n1,A,a@b.co', ROLES)
    expect(noRole.ok && noRole.rows[0]).toMatchObject({ outcome: 'ready', roleName: '' })
  })

  it('refuses a file with no data rows', () => {
    expect(readBulkFile(VENDOR_HEADER, ROLES)).toEqual({ ok: false, error: 'empty', missing: [] })
  })

  it('blocks empty cells, a malformed email, an unknown role and an admin role', () => {
    const read = readBulkFile(
      [
        VENDOR_HEADER,
        ',Name,a@b.co,CALL_CENTER_AGENT',
        '2,,not-an-email,NOPE',
        '3,C,,AUTHZ_ADMIN',
      ].join('\n'),
      ROLES,
    )
    if (!read.ok) throw new Error('expected rows')
    expect(read.rows.map((r) => [r.outcome, r.issues, r.roleName])).toEqual([
      ['blocked', ['missingId'], 'CALL_CENTER_AGENT'],
      ['blocked', ['missingName', 'badEmail', 'unknownRole'], ''],
      // A protected role never survives into roleName — nothing can send it.
      ['blocked', ['missingEmail', 'protectedRole'], ''],
    ])
  })

  it('blocks BOTH copies of an id that appears twice', () => {
    const read = readBulkFile(`${VENDOR_HEADER}\n9,A,a@b.co,\n9,B,b@b.co,\n10,C,c@b.co,`, ROLES)
    if (!read.ok) throw new Error('expected rows')
    expect(read.rows.map((r) => r.outcome)).toEqual(['blocked', 'blocked', 'ready'])
    expect(read.rows[0].issues).toEqual(['duplicateId'])
  })

  it('numbers rows by their line in the file, header included', () => {
    const read = readBulkFile(`${VENDOR_HEADER}\n1,A,a@b.co,\n2,B,b@b.co,`, ROLES)
    expect(read.ok && read.rows.map((r) => r.line)).toEqual([2, 3])
  })
})

describe('buildResultsCsv', () => {
  it('writes the four input columns plus Outcome and Message, ids as text, blocked rows explained', () => {
    const read = readBulkFile(`${VENDOR_HEADER}\n50385,=Evil,a@b.co,CALL_CENTER_AGENT\n2,B,bad,`, ROLES)
    if (!read.ok) throw new Error('expected rows')
    read.rows[0] = { ...read.rows[0], outcome: 'roleFailed', message: 'Not allowed, sorry' }
    const lines = buildResultsCsv(read.rows, t).replace(/^﻿/, '').split('\r\n')
    expect(lines[0]).toBe('sep=,')
    expect(lines[1]).toBe('Employee id,Name,Email,Role,Outcome,Message')
    expect(lines[2]).toBe(`"=""50385""",'=Evil,a@b.co,CALL_CENTER_AGENT,Saved — role not assigned,"Not allowed, sorry"`)
    expect(lines[3]).toBe('"=""2""",B,bad,,Blocked,Email is not well-formed')
  })

  it('has a label for every outcome and issue key', () => {
    for (const k of ['ready', 'blocked', 'exists', 'created', 'roleFailed', 'failed', 'update', 'unchanged', 'updated'])
      expect(t(`bulk.outcome.${k}`)).not.toBe(`bulk.outcome.${k}`)
    for (const k of [
      'missingId',
      'missingName',
      'missingEmail',
      'badEmail',
      'missingMobile',
      'badMobile',
      'duplicateId',
      'unknownRole',
      'protectedRole',
    ])
      expect(t(`bulk.issue.${k}`)).not.toBe(`bulk.issue.${k}`)
    for (const k of ['fillsPhone', 'phoneDiffers', 'roleHeld', 'disabled'])
      expect(t(`bulk.warning.${k}`)).not.toBe(`bulk.warning.${k}`)
    for (const k of ['mobile', 'contact']) expect(t(`bulk.column.${k}`)).not.toBe(`bulk.column.${k}`)
  })
})

describe('tally', () => {
  it('counts every outcome, zeros included', () => {
    const read = readBulkFile(`${VENDOR_HEADER}\n1,A,a@b.co,\n2,B,bad,`, ROLES)
    if (!read.ok) throw new Error('expected rows')
    expect(tally(read.rows)).toEqual({
      ready: 1,
      blocked: 1,
      exists: 0,
      created: 0,
      roleFailed: 0,
      failed: 0,
      update: 0,
      unchanged: 0,
      updated: 0,
    })
  })
})

// ----- the mobile file (oms 1053) ---------------------------------------------------

const MOBILE_ROLES = [...ROLES, role('INVENTORY_TEAM')]
// The inventory team's own sheet, as it was sent.
const TEAM_HEADER = 'CustomerID,CustomerName,Mobile,Role'

const readMobile = (body: string): BulkRow[] => {
  const read = readBulkFile(`${TEAM_HEADER}\n${body}`, MOBILE_ROLES)
  if (!read.ok) throw new Error('expected rows')
  expect(read.mode).toBe('mobile')
  return read.rows
}

const onFile = (over: Partial<OnFile> = {}): OnFile => ({
  displayName: 'Name On File',
  phone: '0541769717',
  phoneClass: 'usable',
  isActive: true,
  ...over,
})

describe('normalizeSaudiMobile', () => {
  it.each([
    ['0541769717', '0541769717'],
    ['541769717', '0541769717'], // Excel dropped the zero
    ['966541769717', '0541769717'],
    ['+966 54 176 9717', '0541769717'],
    ['00966541769717', '0541769717'],
    ['054-176-9717', '0541769717'],
    ['(054) 1769717', '0541769717'],
    ['٠٥٤١٧٦٩٧١٧', '0541769717'],
  ])('reads %j as %s', (raw, want) => expect(normalizeSaudiMobile(raw)).toBe(want))

  it.each(['', '0441769717', '05417697', '05417697170', '+20 100 123 4567', '0000000000', 'abc'])('refuses %j', (raw) =>
    expect(normalizeSaudiMobile(raw)).toBeNull(),
  )
})

describe('readBulkFile — mobile file', () => {
  it("reads the team's sheet: Customer* headers, Arabic names, the mobile normalised, the role resolved", () => {
    const [row] = readMobile('10036,جمعه محمود احمد احمد صغير,541769717,inventory_team')
    expect(row).toMatchObject({
      employeeId: '10036',
      displayName: 'جمعه محمود احمد احمد صغير',
      mobile: '0541769717',
      email: '',
      roleName: 'INVENTORY_TEAM',
      assignRole: true,
      outcome: 'ready',
    })
  })

  it('an Email column wins over a Mobile column — that file is the original door', () => {
    const read = readBulkFile('ID,Name,Email,Mobile\n1,A,a@b.co,0541769717', ROLES)
    expect(read.ok && read.mode).toBe('email')
  })

  it('blocks an empty or non-Saudi mobile, keeping what was written', () => {
    const rows = readMobile('1,A,,INVENTORY_TEAM\n2,B,0441769717,INVENTORY_TEAM')
    expect(rows.map((r) => [r.outcome, r.issues, r.mobile])).toEqual([
      ['blocked', ['missingMobile'], ''],
      ['blocked', ['badMobile'], '0441769717'],
    ])
  })

  it('a new id is created on sms with the mobile, and no email', () => {
    const [row] = readMobile('10036,A,0541769717,INVENTORY_TEAM')
    expect(createInput(row, 'mobile')).toEqual({
      employeeId: '10036',
      displayName: 'A',
      phone: '0541769717',
      deliveryChannel: 'sms',
      isActive: true,
    })
  })
})

describe('planExisting', () => {
  const [row] = readMobile('10036,Sheet Name,0541769717,INVENTORY_TEAM')

  it('email file: an existing id is skipped, never written', () => {
    const read = readBulkFile(`${VENDOR_HEADER}\n1,A,a@b.co,`, ROLES)
    if (!read.ok) throw new Error('expected rows')
    const planned = planExisting(read.rows[0], 'email', onFile(), null)
    expect(planned.outcome).toBe('exists')
    expect(isSendable(planned)).toBe(false)
  })

  it('same number on file: the role only — nothing is upserted', () => {
    const p = planExisting(row, 'mobile', onFile({ phone: '541769717' }), [])
    expect(p).toMatchObject({ outcome: 'update', existed: true, assignRole: true, fillPhone: false, warnings: [] })
  })

  it('a different real number on file: kept, reported, the role still assigned', () => {
    const p = planExisting(row, 'mobile', onFile({ phone: '0555000000' }), [])
    expect(p).toMatchObject({ outcome: 'update', assignRole: true, fillPhone: false, warnings: ['phoneDiffers'] })
  })

  it.each([
    ['missing', ''],
    ['placeholder', '0000012345'],
  ])('a %s number on file is filled from the file', (phoneClass, phone) => {
    const p = planExisting(row, 'mobile', onFile({ phone, phoneClass }), [])
    expect(p).toMatchObject({ outcome: 'update', fillPhone: true, warnings: ['fillsPhone'] })
  })

  it('the fill sends back the name and active flag ON FILE, and no email or channel', () => {
    const p = planExisting(row, 'mobile', onFile({ phone: '', phoneClass: 'missing', isActive: false }), [])
    const input = fillPhoneInput(p)
    expect(input).toEqual({ employeeId: '10036', displayName: 'Name On File', phone: '0541769717', isActive: false })
    expect('email' in input || 'deliveryChannel' in input).toBe(false)
  })

  it('a role already held is not assigned again; with a usable number there is nothing to do', () => {
    const p = planExisting(row, 'mobile', onFile(), ['inventory_team'])
    expect(p).toMatchObject({ outcome: 'unchanged', assignRole: false, warnings: ['roleHeld'] })
    expect(isSendable(p)).toBe(false)
  })

  it('unreadable roles: the assign is attempted', () => {
    expect(planExisting(row, 'mobile', onFile(), null)).toMatchObject({ outcome: 'update', assignRole: true })
  })

  it('a disabled identity is flagged', () => {
    expect(planExisting(row, 'mobile', onFile({ isActive: false }), []).warnings).toEqual(['disabled'])
  })

  it('no role and a usable number: nothing to do', () => {
    const [noRole] = readMobile('10036,A,0541769717,')
    expect(planExisting(noRole, 'mobile', onFile(), null).outcome).toBe('unchanged')
  })
})

describe('buildResultsCsv — mobile file', () => {
  it('carries the mobile and the number on file as text, and warnings in Message', () => {
    const [row] = readMobile('10036,A,0541769717,INVENTORY_TEAM')
    const p = { ...planExisting(row, 'mobile', onFile({ phone: '0555000000' }), []), outcome: 'updated' as const }
    const lines = buildResultsCsv([p], t, 'mobile').replace(/^﻿/, '').split('\r\n')
    expect(lines[1]).toBe('Employee id,Name,Mobile,Mobile on file,Role,Outcome,Message')
    expect(lines[2]).toBe(
      '"=""10036""",A,"=""0541769717""","=""0555000000""",INVENTORY_TEAM,Updated,"A different mobile is on file — kept, not changed"',
    )
  })

  it('names the file by mode', () => {
    expect(resultsFileName(new Date(2026, 11, 6), 'mobile')).toBe('ua-mobile-identities-2026-12-06.csv')
    expect(resultsFileName(new Date(2026, 11, 6))).toBe('ua-external-identities-2026-12-06.csv')
  })
})
