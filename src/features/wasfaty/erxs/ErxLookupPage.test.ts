/**
 * Oms 1066 (BackOffice spec 5005, door 5011) — the erx look-up by reference, drawn to static markup through the real
 * page body, query cache and address. "Nothing found" (the service answered `[]`) is told apart from "the Wasfaty service
 * did not answer" (`WSF-INQ-02`), and one erx's drill-down shows the patient, encounter, diagnoses and prescribed drugs
 * with their trade alternatives.
 */
import { createElement } from 'react'
import { describe, expect, it } from 'vitest'
import { ApiError } from '@/core/api'
import { drawWasfaty, seededWasfaty } from '@/core/wasfaty/test-render'
import { readErxRows } from '@/core/models/wasfaty-inquiry'
import en from '@/locales/en/wasfaty-erxs.json'
import ar from '@/locales/ar/wasfaty-erxs.json'
import { erxsKey } from './api'
import { ERX_WIRE } from './erx-fixtures'
import ErxLookupPage from './ErxLookupPage'

const GRANT = ['WasfatyErxList:03']
const bundles = { 'wasfaty-erxs': { en, ar } }

const draw = (url: string, entries: [readonly unknown[], unknown][] = [], screens = GRANT, lng: 'en' | 'ar' = 'en') =>
  drawWasfaty(createElement(ErxLookupPage), bundles, { client: seededWasfaty(screens, entries), url, lng })

/** A cache whose read of `reference` failed with `code`, as the door's 400 envelope throws it. */
function failed(reference: string, code: string) {
  const client = seededWasfaty(GRANT)
  client
    .getQueryCache()
    .build(client, { queryKey: erxsKey(reference) })
    .setState({ status: 'error', error: new ApiError('business', 'server words', 400, [{ errorCode: code, errorMessage: 'server words', internalErrorCode: '' }]), data: undefined, fetchStatus: 'idle' })
  return drawWasfaty(createElement(ErxLookupPage), bundles, { client, url: `/?ref=${reference}` })
}

const stateOf = (html: string) => /data-lookup-state="([^"]+)"/.exec(html)?.[1]

describe('the erx look-up (oms 1066)', () => {
  it('ErxLookup_NothingFound_DiffersFromServiceDown', () => {
    const nothing = draw('/?ref=REF-404', [[erxsKey('REF-404'), []]])
    const down = failed('REF-404', 'WSF-INQ-02')

    expect(stateOf(nothing)).toBe('nothingFound')
    expect(nothing).toContain(en.lookup.nothingFound)
    expect(nothing).not.toContain(en.lookup.serviceDownTitle)

    expect(stateOf(down)).toBe('serviceDown')
    expect(down).toContain(en.lookup.serviceDownTitle)
    expect(down).not.toContain(en.lookup.nothingFound)
  })

  it('an unconfigured host and any other refusal are neither', () => {
    expect(stateOf(failed('R1', 'WSF-INQ-03'))).toBe('notConfigured')
    const other = failed('R1', 'WSF-INQ-01')
    expect(stateOf(other)).toBe('failed')
    expect(other).toContain('server words')
  })

  it('no reference yet: the prompt, no read', () => {
    expect(stateOf(draw('/'))).toBe('idle')
  })

  it('ErxLookup_OpensOneErx_ShowsDrugsAndTradeAlternatives', () => {
    const html = draw('/?ref=REF-555&open=7', [[erxsKey('REF-555'), readErxRows(ERX_WIRE)]])
    expect(stateOf(html)).toBe('found')
    expect(html).toMatch(/data-erx-detail="7"/)
    // the patient, the encounter and the diagnoses
    expect(html).toMatch(/data-section="patient"[^]*Sara Al-Qahtani/)
    expect(html).toMatch(/data-section="encounter"[^]*FAC-12/)
    expect(html).toMatch(/data-section="diagnoses"[^]*E11\.9[^]*Type 2 diabetes mellitus/)
    // each prescribed drug, with its trade alternatives under it
    const drug = (id: string) => new RegExp(`data-drug="${id}"[^]*?(?=data-drug=|$)`).exec(html)?.[0] ?? ''
    expect(drug('A1')).toContain('Metformin 500 mg tablet')
    expect([...drug('A1').matchAll(/data-trade="([^"]+)"/g)].map((m) => m[1])).toEqual(['100200', '100201'])
    expect(drug('A1')).toContain('Glucophage 500')
    expect(drug('A2')).toContain('Paracetamol 500 mg tablet')
    expect(drug('A2')).not.toContain('data-trade=')
    expect(drug('A2')).toContain(en.detail.noTradeAlternatives)
  })

  it('a row the service sent no model for says so instead of an empty drill-down', () => {
    const html = draw('/?ref=REF-555&open=8', [[erxsKey('REF-555'), readErxRows(ERX_WIRE)]])
    expect(html).toMatch(/data-erx-detail="8"/)
    expect(html).toContain(en.detail.noModel)
  })

  it('draws in Arabic with the same structure', () => {
    const html = draw('/?ref=REF-555&open=7', [[erxsKey('REF-555'), readErxRows(ERX_WIRE)]], GRANT, 'ar')
    expect(html).toContain(ar.detail.drugs)
    expect(html).toMatch(/data-trade="100201"/)
  })

  it('🚩 without the grant: the denial, no look-up', () => {
    const html = draw('/?ref=REF-555', [[erxsKey('REF-555'), readErxRows(ERX_WIRE)]], ['WasfatyAprList:03'])
    expect(html).toContain(en.access.deniedTitle)
    expect(html).not.toContain('data-lookup-state')
  })
})
