import { describe, expect, it } from 'vitest'
import { readAddressValue, reportAddress, type AddressValue } from './report-address'

// BackOffice 4918 (spec 4915): the console's `?report=<key>` address also carries parameter values, so a drill-down (4919)
// or a shared link lands on a filled form. One value per parameter kind; building then reading gives back what was built.

const KINDS: Record<string, AddressValue> = {
  period: { kind: 'dateRange', from: '2026-11-03', to: '2026-11-05' },
  stores: { kind: 'codeList', codes: ['P101', 'P 202', 'S&1'] },
  differentOnly: { kind: 'flag', on: true },
  total: { kind: 'flag', on: false },
  source: { kind: 'choice', value: 'SAP' },
}

const query = (href: string) => new URLSearchParams(href.slice(href.indexOf('?')))

describe('the report address', () => {
  it('is the console with the report key; no value is the address of today', () => {
    expect(reportAddress('PosSapItemCompareReport')).toBe('/reporting/console?report=PosSapItemCompareReport')
  })

  it('spells each kind as fixed for the drill-down', () => {
    const href = reportAddress('PosSapItemCompareReport', {
      period: { kind: 'dateRange', from: '2026-11-03', to: '2026-11-03' },
      stores: { kind: 'codeList', codes: ['P101', 'P102'] },
      differentOnly: { kind: 'flag', on: true },
    })
    expect(decodeURIComponent(href)).toBe(
      '/reporting/console?report=PosSapItemCompareReport&p.period.from=2026-11-03&p.period.to=2026-11-03&p.stores=P101,P102&p.differentOnly=1',
    )
  })

  it('🔑 round-trips every parameter kind', () => {
    const params = query(reportAddress('R', KINDS))
    expect(params.get('report')).toBe('R')
    for (const [key, value] of Object.entries(KINDS)) expect(readAddressValue(params, key, value.kind), key).toEqual(value)
  })

  it('a key the address does not carry reads as nothing', () => {
    const params = query(reportAddress('R', { stores: KINDS.stores }))
    expect(readAddressValue(params, 'period', 'dateRange')).toBeUndefined()
    expect(readAddressValue(params, 'differentOnly', 'flag')).toBeUndefined()
    expect(readAddressValue(params, 'source', 'choice')).toBeUndefined()
    expect(readAddressValue(params, 'stores', 'constant')).toBeUndefined()
  })

  it('a flag that is neither on nor off reads as nothing; a malformed day reads as blank', () => {
    const params = new URLSearchParams('p.f=maybe&p.g=0&p.d.from=2026-13-45&p.d.to=2026-11-03&p.e.from=yesterday')
    expect(readAddressValue(params, 'f', 'flag')).toBeUndefined()
    expect(readAddressValue(params, 'g', 'flag')).toEqual({ kind: 'flag', on: false })
    expect(readAddressValue(params, 'd', 'dateRange')).toEqual({ kind: 'dateRange', from: '', to: '2026-11-03' })
    expect(readAddressValue(params, 'e', 'dateRange')).toEqual({ kind: 'dateRange', from: '', to: '' })
  })
})
