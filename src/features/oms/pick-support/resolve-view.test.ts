/** The Search tab's reading of a Resolve answer, and its URL state (ticket 496, brief 2691). */
import { describe, expect, it } from 'vitest'
import type {
  PickSupportApprovalDocument,
  PickSupportResolution,
  PickSupportResolvedHost,
  PickSupportSerialHold,
} from '@/core/models/pick-support'
import { oneDeliveryResolution } from '@/core/pick-support/__fixtures__/brief'
import { openable, resolveView, searchFromParams, searchToParams } from './resolve-view'

const hold = (over: Partial<PickSupportSerialHold> = {}): PickSupportSerialHold => ({
  serialNumber: 'SN12345',
  gtin: '06281234567890',
  documentNo: 'PD0001234',
  sourceType: 'OMS',
  sourceKey: '8006777365',
  storeCode: '1112',
  documentState: 'PUTBACK',
  consumedByTrx: '',
  deliveryNo: '8006777365',
  hold: 'PUT_BACK_BASKET',
  shapes: [],
  explanationEn: 'A put-back basket.',
  explanationAr: 'سلة إرجاع.',
  ...over,
})

describe('resolveView', () => {
  it('one delivery and no serials opens its diagnosis', () => {
    expect(resolveView(oneDeliveryResolution())).toEqual({ kind: 'diagnosis', deliveryNo: '8006777365' })
  })

  it('several deliveries give a pick list, in the server order', () => {
    const one = oneDeliveryResolution()
    const r: PickSupportResolution = {
      ...one,
      key: '1000456789',
      deliveries: [
        { ...one.deliveries[0], matchedBy: ['ORDER'] },
        { ...one.deliveries[0], deliveryNo: '8006777366', matchedBy: ['ORDER'], shapes: [] },
      ],
    }
    const view = resolveView(r)
    expect(view.kind).toBe('list')
    if (view.kind === 'list') expect(view.deliveries.map((d) => d.deliveryNo)).toEqual(['8006777365', '8006777366'])
  })

  it('serials give the holds table — even with one delivery, which it carries along', () => {
    const one = oneDeliveryResolution()
    const holds = [hold(), hold({ documentNo: 'PD0000999', hold: 'STUCK', shapes: ['DONOR_AT_OLD_ORDER_STORE'] })]
    const view = resolveView({ ...one, key: 'SN12345', serials: holds })
    expect(view).toEqual({ kind: 'holds', holds, deliveries: one.deliveries, hosts: [] })
  })

  it('matched:false gives the server sentence, EN and AR', () => {
    const view = resolveView({
      key: 'ZZZ',
      matched: false,
      messageEn: "Nothing matches 'ZZZ'.",
      messageAr: "لا شيء يطابق 'ZZZ'.",
      deliveries: [],
      serials: [],
    })
    expect(view).toEqual({ kind: 'noMatch', messageEn: "Nothing matches 'ZZZ'.", messageAr: "لا شيء يطابق 'ZZZ'." })
  })

  it('a match that names nothing is an empty list, not a diagnosis', () => {
    expect(resolveView({ ...oneDeliveryResolution(), deliveries: [] })).toEqual({ kind: 'list', deliveries: [], hosts: [] })
  })
})

const wpHost = (over: Partial<PickSupportResolvedHost> = {}): PickSupportResolvedHost => ({
  hostSourceType: 'WP',
  hostKey: '98765',
  hostLabel: 'Wasfaty+ order 98765',
  hostLabelAr: 'طلب وصفتي بلس 98765',
  currentStore: '1139',
  matchedBy: ['DONOR_HOST'],
  shapes: ['DONOR_AT_OLD_ORDER_STORE'],
  ...over,
})

describe('donor hosts (ticket 672, BackOffice spec 3242)', () => {
  it('a DONOR_HOST lookup lists its host rows, with their shapes, in the server order', () => {
    const hosts = [wpHost(), wpHost({ hostSourceType: 'PSES', hostKey: '01K8ZQ', hostLabel: 'Prescription session PS-01K8ZQ', shapes: [] })]
    const view = resolveView({ ...oneDeliveryResolution(), key: '98765', deliveries: [], hosts })
    expect(view).toEqual({ kind: 'list', deliveries: [], hosts })
    if (view.kind === 'list') expect(view.hosts[0].shapes).toEqual(['DONOR_AT_OLD_ORDER_STORE'])
  })

  it('one host alone is still a list row, never a delivery diagnosis', () => {
    const view = resolveView({ ...oneDeliveryResolution(), key: '98765', deliveries: [], hosts: [wpHost()] })
    expect(view.kind).toBe('list')
  })

  it('one delivery beside a host lists both', () => {
    const one = oneDeliveryResolution()
    const view = resolveView({ ...one, key: 'DR1', hosts: [wpHost()] })
    expect(view).toEqual({ kind: 'list', deliveries: one.deliveries, hosts: [wpHost()] })
  })

  it('a host row opens its diagnosis by its key', () => {
    expect(openable({ kind: 'list', deliveries: [], hosts: [wpHost()] })).toEqual(['98765'])
    expect(openable({ kind: 'holds', deliveries: [], holds: [], hosts: [wpHost({ hostKey: ' 4242 ' })] })).toEqual(['4242'])
  })

  it('an older server sends no hosts: one delivery opens its diagnosis, exactly as today', () => {
    const older = oneDeliveryResolution()
    expect('hosts' in older).toBe(false)
    expect(resolveView(older)).toEqual({ kind: 'diagnosis', deliveryNo: '8006777365' })
  })
})

describe('openable', () => {
  it("a list opens its own deliveries, holds theirs and their holds' deliveries, the rest nothing", () => {
    const d = oneDeliveryResolution().deliveries[0]
    expect(openable({ kind: 'list', deliveries: [d, { ...d, deliveryNo: '8006777366' }], hosts: [] })).toEqual(['8006777365', '8006777366'])
    expect(openable({ kind: 'holds', deliveries: [], hosts: [], holds: [hold({ deliveryNo: '8006777399' }), hold({ deliveryNo: '' })] })).toEqual(['8006777399'])
    expect(openable({ kind: 'diagnosis', deliveryNo: '8006777365' })).toEqual([])
    expect(openable({ kind: 'noMatch', messageEn: '', messageAr: '' })).toEqual([])
  })
})

describe('search URL state', () => {
  it('reads the key and the opened delivery, trimmed', () => {
    expect(searchFromParams(new URLSearchParams('key=%208006777365%20&delivery=8006777366'))).toEqual({
      key: '8006777365',
      delivery: '8006777366',
    })
    expect(searchFromParams(new URLSearchParams(''))).toEqual({ key: '', delivery: '' })
  })

  it('drops blanks, and a delivery without a key', () => {
    expect(searchToParams({ key: '8006777365', delivery: '' }).toString()).toBe('key=8006777365')
    expect(searchToParams({ key: ' ', delivery: '8006777366' }).toString()).toBe('')
    expect(searchToParams({ key: '1000456789', delivery: '8006777366' }).toString()).toBe('key=1000456789&delivery=8006777366')
  })
})

const approval = (over: Partial<PickSupportApprovalDocument> = {}): PickSupportApprovalDocument => ({
  documentNo: 'PD0009001',
  sourceType: 'WSFT',
  sourceKey: 'APR-77120',
  storeCode: '1139',
  state: 'VOIDED',
  voidReason: 'EXPIRED',
  consumedByTrx: '',
  lastActAt: '2026-12-08T10:00:00',
  matchedBy: ['APPROVAL'],
  units: [],
  explanationEn: 'A Wasfaty approval pick at 1139; it has no delivery.',
  explanationAr: 'تجهيز موافقة وصفتي في 1139؛ لا توصيل له.',
  mayBeReleased: false,
  customerMobile: '',
  ...over,
})

describe('approval picks (BackOffice 2806, found by approval number in 5026)', () => {
  it('an answer naming only approval picks is a list of them, not "names no delivery"', () => {
    const view = resolveView({ ...oneDeliveryResolution(), key: 'APR-77120', deliveries: [], approvalDocuments: [approval()] })
    expect(view.kind).toBe('list')
    if (view.kind === 'list') {
      expect((view.approvals ?? []).map((a) => a.documentNo)).toEqual(['PD0009001'])
      expect(view.deliveries).toEqual([])
    }
  })

  it('one delivery beside an approval pick lists both rather than opening the delivery', () => {
    const view = resolveView({ ...oneDeliveryResolution(), approvalDocuments: [approval()] })
    expect(view.kind).toBe('list')
  })

  it('a serial held on an approval pick keeps the holds view, with the approval beside it', () => {
    const view = resolveView({ ...oneDeliveryResolution(), deliveries: [], serials: [hold()], approvalDocuments: [approval()] })
    expect(view.kind).toBe('holds')
    if (view.kind === 'holds') expect(view.approvals).toHaveLength(1)
  })

  it('an older server sends no approvalDocuments: the answer reads as before', () => {
    expect(resolveView(oneDeliveryResolution())).toEqual({ kind: 'diagnosis', deliveryNo: '8006777365' })
    const view = resolveView({ ...oneDeliveryResolution(), deliveries: [] })
    if (view.kind === 'list') expect(view.approvals ?? []).toEqual([])
  })

  it('an approval row opens no diagnosis: it has no delivery', () => {
    expect(openable({ kind: 'list', deliveries: [], hosts: [], approvals: [approval()] })).toEqual([])
  })
})
