/**
 * Ticket 1015 (BackOffice spec 4695, door 4699) — the delivery page's back-link to the invoice that billed it:
 * `GET PosTransactionConsole/ByDelivery?deliveryNo=`, read field by field, each row turned into the console's address,
 * and asked only by a holder of `PosTransactionConsole:03`. Built before 4699 exists: `api.get` is mocked with the
 * prototype's transactions as the door is to serve them.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { permissionsOf } from '@/core/permissions'

/** What 4699 is to serve for delivery 8007012345 (the prototype's sale B; `features/pos/transactions/__fixtures__/connected`
 *  builds the same row — a core test may not import a feature). */
const B_ID = '01JEB7Q5ZT0000000000000B01'
const byDeliveryAnswer = (_deliveryNo: string) => [{ transactionId: B_ID, storeId: 'P001', receiptNumber: 'P001-0091-008812', kind: 'Sale', state: 'Invoiced' }]

const api = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock('@/core/api', async (actual) => ({ ...(await actual<typeof import('@/core/api')>()), api }))

const { byDeliveryKey, deliveryInvoiceLinks, posTransactionsByDelivery, readByDelivery } = await import('./by-delivery')
const { canViewPosTransactions, posTransactionPath } = await import('./access')

beforeEach(() => api.get.mockReset())

describe('the door', () => {
  it('GET PosTransactionConsole/ByDelivery with the delivery number, trimmed; the rows read field by field', async () => {
    api.get.mockResolvedValue(byDeliveryAnswer('8007012345'))
    const rows = await posTransactionsByDelivery(' 8007012345 ')
    expect(api.get).toHaveBeenCalledWith('PosTransactionConsole/ByDelivery', { deliveryNo: '8007012345' })
    expect(rows).toEqual([{ transactionId: B_ID, storeId: 'P001', receiptNumber: 'P001-0091-008812', kind: 'Sale', state: 'Invoiced' }])
  })

  it('a missing or malformed answer is no rows; a { rows } envelope is read too', () => {
    expect(readByDelivery(undefined)).toEqual([])
    expect(readByDelivery({ rows: [{ transactionId: 'T1', storeId: 1208, receiptNumber: 'R', kind: 'Return', state: 'Voided', extra: 1 }] })).toEqual([
      { transactionId: 'T1', storeId: '1208', receiptNumber: 'R', kind: 'Return', state: 'Voided' },
    ])
    expect(readByDelivery([{ storeId: 'P001' }])).toEqual([])
  })

  it('its key is per delivery', () => {
    expect(byDeliveryKey('8007012345')).not.toEqual(byDeliveryKey('8007019876'))
  })
})

describe('the delivery page shows Invoice only with the grant', () => {
  const rows = readByDelivery(byDeliveryAnswer('8007012345'))

  it('a holder of PosTransactionConsole:03 gets one Invoice link per transaction, to the console', () => {
    const links = deliveryInvoiceLinks(rows, permissionsOf({ screens: ['PosTransactionConsole:03'] }))
    expect(links).toEqual([{ to: posTransactionPath(rows[0].transactionId), receiptNumber: 'P001-0091-008812', storeId: 'P001', isReturn: false, state: 'Invoiced' }])
    expect(links[0].to).toBe(`/pos/transactions/${rows[0].transactionId}`)
  })

  it('anyone else gets none, whatever else they hold; a pending answer grants nothing', () => {
    const everything = permissionsOf({ screens: ['DocumentDetails:03', 'RetailInvoice:03', 'PosTransactionConsole:06', 'Nphies:03'] })
    expect(deliveryInvoiceLinks(rows, everything)).toEqual([])
    expect(deliveryInvoiceLinks(rows, permissionsOf(null))).toEqual([])
    expect(canViewPosTransactions(everything)).toBe(false)
  })

  it('a return leg is marked as a return', () => {
    const links = deliveryInvoiceLinks(readByDelivery([{ transactionId: 'T2', storeId: '1208', receiptNumber: 'R2', kind: 'ExchangeReturn', state: 'Invoiced' }]), permissionsOf({ screens: ['PosTransactionConsole:03'] }))
    expect(links[0].isReturn).toBe(true)
  })
})
