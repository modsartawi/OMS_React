/**
 * Ticket 4569 (BackOffice spec 4563) — the Care Connect console's three addresses: the list, one order's case and the
 * manager's settings, all under the Insurance area's one route file. The settings leaf is static, so it is never read as
 * an order number; a case asks the door only for an order number it can name, and every link out lands on a route the
 * app answers.
 */
import { matchRoutes, type RouteObject } from 'react-router'
import { describe, expect, it } from 'vitest'
import { insuranceRoute } from '@/app/insurance-routes'
import {
  CARE_CONNECT_PATH,
  CARE_CONNECT_SETTINGS_PATH,
  careConnectCasePath,
  documentNoOf,
  documentPagePath,
  familyPath,
  orderPagePath,
  outcomesPath,
} from './paths'

const routes: RouteObject[] = [{ path: '/', children: [insuranceRoute] }]
const leaf = (url: string) => matchRoutes(routes, url)?.at(-1)

describe('the three leaves', () => {
  it('the list at /insurance/care-connect', () => {
    expect(CARE_CONNECT_PATH).toBe('/insurance/care-connect')
    expect(leaf(CARE_CONNECT_PATH)?.route.path).toBe('care-connect')
  })

  it('one order at /insurance/care-connect/:documentNo', () => {
    expect(careConnectCasePath('1006358459')).toBe('/insurance/care-connect/1006358459')
    const m = leaf(careConnectCasePath('1006358459'))
    expect(m?.route.path).toBe('care-connect/:documentNo')
    expect(m?.params.documentNo).toBe('1006358459')
  })

  it('the settings at /insurance/care-connect/settings — a static leaf, never an order number', () => {
    expect(CARE_CONNECT_SETTINGS_PATH).toBe('/insurance/care-connect/settings')
    expect(leaf(CARE_CONNECT_SETTINGS_PATH)?.route.path).toBe('care-connect/settings')
  })

  it('each leaf is lazy: the console is not in the main bundle', () => {
    for (const path of ['care-connect', 'care-connect/:documentNo', 'care-connect/settings']) {
      const route = insuranceRoute.children?.find((r) => r.path === path)
      expect([path, typeof route?.lazy]).toEqual([path, 'function'])
    }
  })

  it('the pattern leaves still answer beside them', () => {
    expect(leaf('/insurance/patterns')?.route.path).toBe('patterns')
    expect(leaf('/insurance/patterns/settings')?.route.path).toBe('patterns/settings')
  })
})

describe('the order number an address names', () => {
  it('is kept trimmed', () => {
    expect(documentNoOf(' 1006358459 ')).toBe('1006358459')
  })

  it('is null when blank or not a document number, so the door is never asked', () => {
    for (const bad of [undefined, '', '   ', '1006/358', '../x', 'a b', '1'.repeat(21)]) expect([bad, documentNoOf(bad)]).toEqual([bad, null])
  })

  it('is escaped in a case link', () => {
    expect(careConnectCasePath('A#1')).toBe('/insurance/care-connect/A%231')
  })
})

describe('the links out', () => {
  it('the existing order page and its family section', () => {
    expect(orderPagePath('1006358459')).toBe('/oms/document/1006358459')
    expect(familyPath('1006358459')).toBe('/oms/document/1006358459#doc-family')
  })

  it('the line-outcomes report over the order’s store and placed day', () => {
    expect(outcomesPath({ storeCode: 'P077', placedAt: '2026-11-28T09:14:00' })).toBe('/oms/bupa-line-outcomes?from=2026-11-28&to=2026-11-28&store=P077')
    expect(outcomesPath({ storeCode: '', placedAt: '' })).toBe('/oms/bupa-line-outcomes')
  })

  it('a family member opens on its own web page, or on none', () => {
    expect(documentPagePath({ no: '8000123', pageKind: 'delivery' })).toBe('/oms/delivery/8000123')
    expect(documentPagePath({ no: '1006358459', pageKind: 'document' })).toBe('/oms/document/1006358459')
    expect(documentPagePath({ no: '3000999', pageKind: null })).toBeNull()
    expect(documentPagePath({ no: '3000999', pageKind: 'billing' })).toBeNull()
  })
})
