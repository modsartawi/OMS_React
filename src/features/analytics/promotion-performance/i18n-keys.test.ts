/**
 * Ticket 4509 — `promotion-performance` ships English and Arabic together (the page switches between them): the Arabic
 * mirrors the English keys exactly, and the Arabic is Arabic.
 */
import { describe, expect, it } from 'vitest'
import en from '@/locales/en/promotion-performance.json'
import ar from '@/locales/ar/promotion-performance.json'

const leaves = (node: unknown, prefix = ''): string[] =>
  typeof node !== 'object' || node === null ? [prefix] : Object.entries(node).flatMap(([k, v]) => leaves(v, prefix ? `${prefix}.${k}` : k))

describe('promotion-performance — en and ar', () => {
  it('mirror each other', () => {
    expect(leaves(ar).sort()).toEqual(leaves(en).sort())
  })

  it('the Arabic is Arabic, not English left in place', () => {
    for (const text of [ar.title, ar.tiles.title, ar.readAs.label, ar.header.partOf, ar.find.placeholder, ar.buyers.title, ar.buyers.caution, ar.buyers.cameBack.tooEarly, ar.buyers.cameBack.noRegularPeriod]) expect(text).toMatch(/[؀-ۿ]/)
  })
})
