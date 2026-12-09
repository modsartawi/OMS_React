/** Oms 1069 — the drug list's pure reading: the address, and an action's answer replacing its drug's rows in place. */
import { describe, expect, it } from 'vitest'
import { readWasfatyDrugRows } from '@/core/models/wasfaty-drugs'
import { DRUG_WIRE } from './drug-fixtures'
import { drugListFromParams, drugListToParams, selectedDrug, withFreshDrugRows } from './drug-list'

const rows = readWasfatyDrugRows(DRUG_WIRE)
const keys = (list: typeof rows) => list.map((r) => `${r.drugId}|${r.itemNumber}`)

describe('the drug list (oms 1069)', () => {
  it('reads its address and writes back the canonical form', () => {
    const a = drugListFromParams(new URLSearchParams('q=pan&show=blocked&drug=13&item=200300'))
    expect(a).toEqual({ q: 'pan', show: 'blocked', drug: 13, item: '200300' })
    expect(drugListToParams(a).toString()).toBe('q=pan&show=blocked&drug=13&item=200300')
    expect(drugListFromParams(new URLSearchParams('show=junk&drug=-1&item=X'))).toEqual({ q: '', show: 'all', drug: null, item: '' })
  })

  it('a selected item that left the list falls back to its drug’s first row', () => {
    expect(selectedDrug(rows, { drug: 12, item: 'gone' })?.itemNumber).toBe('100200')
    expect(selectedDrug(rows, { drug: 99, item: '' })).toBeNull()
  })

  it('fresh rows replace the drug where it stood; fewer or more rows, others untouched', () => {
    const one = readWasfatyDrugRows([{ ...DRUG_WIRE[0], blocked: true }])
    expect(keys(withFreshDrugRows(rows, 12, one))).toEqual(['12|100200', '13|200300'])
    const two = readWasfatyDrugRows([{ ...DRUG_WIRE[2], itemNumber: '200300' }, { ...DRUG_WIRE[2], itemNumber: '200301' }])
    expect(keys(withFreshDrugRows(rows, 13, two))).toEqual(['12|100200', '12|100201', '13|200300', '13|200301'])
    expect(keys(withFreshDrugRows(rows, 12, []))).toEqual(['13|200300'])
  })

  it('the reader drops a row without a drug id and keeps null numbers null', () => {
    const [r] = readWasfatyDrugRows([{ ...DRUG_WIRE[0], price: null, isDelivery: null }, { tradeName: 'no id' }])
    expect(r.price).toBeNull()
    expect(r.isDelivery).toBeNull()
    expect(readWasfatyDrugRows([{ tradeName: 'no id' }])).toEqual([])
  })
})
