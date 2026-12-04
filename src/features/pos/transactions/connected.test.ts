/**
 * Ticket 1015 (BackOffice spec 4695, door 4699) — the console's connected rail: each `connected[]` document read off the
 * wire, and each kind turned into its own screen's route. Built before 4699 exists: the answers are the prototype's
 * transactions as 4699 is to serve them (`__fixtures__/connected`).
 */
import { describe, expect, it } from 'vitest'
import { permissionsOf } from '@/core/permissions'
import { hasLocaleKey } from '@/core/test/locale'
import en from '@/locales/en/pos-transactions.json'
import ar from '@/locales/ar/pos-transactions.json'
import { connectedOf } from './__fixtures__/connected'
import { consoleAnswer, fixture } from './__fixtures__/door'
import { CONNECTED_KINDS, connectedView, readConnected } from './connected'
import { readConsole } from './wire'
import { CONNECTED_STATES } from './words'

const holding = (...screens: string[]) => permissionsOf({ screens })
const VIEWER = holding('PosTransactionConsole:03')
const WITH_NPHIES = holding('PosTransactionConsole:03', 'Nphies:03')

const docsOf = (key: Parameters<typeof fixture>[0], unavailable: string[] = []) => readConnected(connectedOf(fixture(key), unavailable))!
const viewOf = (key: Parameters<typeof fixture>[0], kind: string, p = VIEWER, unavailable: string[] = []) => {
  const c = readConsole(consoleAnswer(fixture(key)))
  const doc = docsOf(key, unavailable).find((d) => d.kind === kind)!
  return connectedView(doc, c.header, p)
}

describe('the wire', () => {
  it('reads each document field by field; a blank link is no link', () => {
    expect(readConnected([{ kind: 'shift', key: 'SH-1', label: '2026-12-04', state: 'OPEN', source: 'PosShift', link: '', extra: 1 }])).toEqual([
      { kind: 'shift', key: 'SH-1', label: '2026-12-04', state: 'OPEN', source: 'PosShift', link: null },
    ])
  })

  it('a door that serves no connected list reads as null (the rail says so), not as an empty list', () => {
    expect(readConnected(undefined)).toBeNull()
    expect(readConnected([])).toEqual([])
    expect(readConsole({ header: {} }).connected).toBeNull()
    expect(readConsole(consoleAnswer(fixture('B'))).connected?.map((d) => d.kind)).toEqual(['return', 'return', 'delivery', 'order', 'shadow', 'sap', 'billing', 'shift'])
  })
})

describe('each connected kind maps to its route, and Nphies degrades to a tooltip without the grant', () => {
  it('original, return and exchange open inside the console', () => {
    expect(viewOf('D', 'original').target).toEqual({ to: `/pos/transactions/${fixture('B').header.transactionId}` })
    expect(viewOf('B', 'return').target).toEqual({ to: `/pos/transactions/${fixture('D').header.transactionId}` })
    expect(viewOf('EXR', 'exchange').target).toEqual({ to: `/pos/transactions/${fixture('EXS').header.transactionId}` })
  })

  it('the delivery and the order open their OMS pages', () => {
    expect(viewOf('B', 'delivery').target).toEqual({ to: '/oms/delivery/8007012345' })
    expect(viewOf('B', 'order').target).toEqual({ to: '/oms/document/1005561234' })
  })

  it('the shadow trx opens Retail Invoice and SAP the IDoc inspector, both on (store, receipt number)', () => {
    expect(viewOf('B', 'shadow').target).toEqual({ to: '/reports/invoice?store=P001&trx=P001-0091-008812' })
    expect(viewOf('B', 'sap').target).toEqual({ to: '/reports/idoc-inspector?store=P001&trx=P001-0091-008812' })
  })

  it('the billing document opens its OMS page; the shift has no screen', () => {
    expect(viewOf('B', 'billing').target).toEqual({ to: '/oms/document/BH-8007012345-1' })
    expect(viewOf('B', 'shift').target).toBeNull()
  })

  it('insurance opens the insurance invoices on its authorization id', () => {
    expect(viewOf('C', 'insurance').target).toEqual({ to: '/insurance/invoices?q=230045871' })
  })

  it('Nphies opens the undispense page only for a holder of Nphies:03; anyone else gets a tooltip naming the authorization', () => {
    expect(viewOf('C', 'nphies', WITH_NPHIES).target).toEqual({ to: '/nphies/undispense?authId=230045871' })
    expect(viewOf('C', 'nphies', VIEWER).target).toEqual({ hint: 'nphies', value: '230045871' })
  })

  it('a link value is escaped, and an unknown kind or a document with no link value opens nothing', () => {
    const h = readConsole(consoleAnswer(fixture('A'))).header
    expect(connectedView({ kind: 'delivery', key: 'a/b', label: '', state: '', source: 'x', link: 'a/b' }, h, VIEWER).target).toEqual({ to: '/oms/delivery/a%2Fb' })
    expect(connectedView({ kind: 'recall', key: 'R1', label: '', state: '', source: 'x', link: 'R1' }, h, VIEWER).target).toBeNull()
    expect(connectedView({ kind: 'order', key: '1005', label: '', state: '', source: 'x', link: null }, h, VIEWER).target).toBeNull()
  })

  it('a transaction is named by its receipt (the label); every other document by its own number', () => {
    expect(viewOf('D', 'original')).toMatchObject({ primary: 'P001-0091-008812', secondary: '' })
    expect(viewOf('B', 'delivery')).toMatchObject({ primary: '8007012345' })
    expect(viewOf('B', 'delivery').secondary).toMatch(/^delivery · EXPRESS · /)
  })
})

describe('an unavailable document renders greyed', () => {
  it('is kept, greyed, with no link, even for a kind that links and a holder of every grant', () => {
    const v = viewOf('C', 'nphies', WITH_NPHIES, ['nphies'])
    expect(v).toMatchObject({ unavailable: true, target: null, kind: 'nphies', source: "NphiesUndispenseRequest (4649's rule)" })
    expect(viewOf('B', 'sap', VIEWER, ['sap'])).toMatchObject({ unavailable: true, target: null })
  })

  it('a readable document is not greyed', () => {
    expect(viewOf('B', 'sap').unavailable).toBe(false)
  })
})

describe('the rail speaks en and ar', () => {
  it.each([
    ['en', en],
    ['ar', ar],
  ])('%s: every kind, the unavailable note, the Nphies hint and the empty rail', (_lang, locale) => {
    const keys = [
      ...CONNECTED_KINDS.map((k) => `connected.kind.${k}`),
      ...CONNECTED_STATES.map((s) => `connected.state.${s}`),
      'connected.none',
      'connected.unavailable',
      'connected.askNphies',
    ]
    for (const key of keys) expect([key, hasLocaleKey(locale, key)]).toEqual([key, true])
  })

  it('says "could not be read", as the ticket does', () => {
    expect(en.connected.unavailable).toBe('could not be read')
  })
})
