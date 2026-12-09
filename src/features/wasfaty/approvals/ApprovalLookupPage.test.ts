/**
 * Oms 1066 (BackOffice spec 5005, doors 5011) — the approval look-up by reference, drawn to static markup through the
 * real page body, query cache and address. One approval's drill-down shows the authorization, its activities, the
 * diagnoses and the status — and it is READ-ONLY: WPF's Request approval / Claim submission / Print stickers stubs are not
 * copied, and nothing on the drill-down can be typed into or pressed but Close.
 */
import { createElement } from 'react'
import { describe, expect, it } from 'vitest'
import { ApiError } from '@/core/api'
import { drawWasfaty, seededWasfaty } from '@/core/wasfaty/test-render'
import { readAprModel, readAprRows } from '@/core/models/wasfaty-inquiry'
import en from '@/locales/en/wasfaty-approvals.json'
import ar from '@/locales/ar/wasfaty-approvals.json'
import { aprsKey, aprViewKey } from './api'
import { APR_VIEW_WIRE, APR_WIRE } from './apr-fixtures'
import ApprovalLookupPage from './ApprovalLookupPage'

const GRANT = ['WasfatyAprList:03']
const bundles = { 'wasfaty-approvals': { en, ar } }
const ROWS = readAprRows(APR_WIRE)

const draw = (url: string, entries: [readonly unknown[], unknown][] = [], screens = GRANT, lng: 'en' | 'ar' = 'en') =>
  drawWasfaty(createElement(ApprovalLookupPage), bundles, { client: seededWasfaty(screens, entries), url, lng })

const stateOf = (html: string) => /data-lookup-state="([^"]+)"/.exec(html)?.[1]
const detailOf = (html: string) => /<section[^>]*data-apr-detail[^]*?<\/section>/.exec(html)?.[0] ?? ''

describe('the approval look-up (oms 1066)', () => {
  it('ApprovalLookup_OpensOneApproval_ReadOnly', () => {
    const html = draw('/?ref=REF-555&open=31', [[aprsKey('REF-555'), ROWS]])
    expect(stateOf(html)).toBe('found')
    const detail = detailOf(html)
    expect(detail).toMatch(/data-apr-detail="31"/)
    // the status, the authorization, the diagnoses and the activities
    expect(detail).toMatch(/data-section="status"[^]*Approved/)
    expect(detail).toMatch(/data-flag="partially"[^>]*data-on="true"/)
    expect(detail).toMatch(/data-section="authorization"[^]*AUTH-4411[^]*PAY-9911/)
    expect(detail).toMatch(/data-section="diagnoses"[^]*E11\.9/)
    expect([...detail.matchAll(/data-activity="([^"]+)"/g)].map((m) => m[1])).toEqual(['AC1', 'AC2'])
    expect(detail).toContain('Not medically necessary')
    // read-only: no control but the Close link, and none of WPF's stubs
    expect(detail).not.toMatch(/<(button|input|select|textarea)\b/)
    expect(detail).not.toMatch(/data-action=/)
    for (const word of ['Request approval', 'Claim submission', 'Print stickers']) expect(detail).not.toContain(word)
    expect(detail).toMatch(/data-close-detail/)
  })

  it('a row without an embedded model reads the view door instead', () => {
    const html = draw('/?ref=REF-555&open=32', [
      [aprsKey('REF-555'), ROWS],
      [aprViewKey(32), readAprModel(APR_VIEW_WIRE)],
    ])
    const detail = detailOf(html)
    expect(detail).toMatch(/data-apr-detail="32"/)
    expect(detail).toMatch(/data-section="authorization"[^]*AUTH-4411/)
  })

  it('a view door that answers null says no detail', () => {
    const html = draw('/?ref=REF-555&open=32', [
      [aprsKey('REF-555'), ROWS],
      [aprViewKey(32), null],
    ])
    expect(detailOf(html)).toContain(en.detail.noModel)
  })

  it('nothing found is not the service being down', () => {
    expect(stateOf(draw('/?ref=REF-404', [[aprsKey('REF-404'), []]]))).toBe('nothingFound')
    const client = seededWasfaty(GRANT)
    client
      .getQueryCache()
      .build(client, { queryKey: aprsKey('REF-404') })
      .setState({ status: 'error', error: new ApiError('business', 'x', 400, [{ errorCode: 'WSF-INQ-02', errorMessage: 'x', internalErrorCode: '' }]), data: undefined, fetchStatus: 'idle' })
    const down = drawWasfaty(createElement(ApprovalLookupPage), bundles, { client, url: '/?ref=REF-404' })
    expect(stateOf(down)).toBe('serviceDown')
    expect(down).toContain(en.lookup.serviceDownTitle)
  })

  it('draws in Arabic with the same structure', () => {
    const html = draw('/?ref=REF-555&open=31', [[aprsKey('REF-555'), ROWS]], GRANT, 'ar')
    expect(html).toContain(ar.detail.activities)
    expect(html).toMatch(/data-activity="AC2"/)
  })

  it('🚩 without the grant: the denial, no look-up', () => {
    const html = draw('/?ref=REF-555', [[aprsKey('REF-555'), ROWS]], ['WasfatyErxList:03'])
    expect(html).toContain(en.access.deniedTitle)
    expect(html).not.toContain('data-lookup-state')
  })
})
