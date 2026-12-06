import { createElement } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from '@/core/api'
import { OWNER_DOORS, type ReportTableSchema } from './api'
import { BLANK_VALUE, KeySetFilter, KeySetFilterBody, keySetModel, keySetOptions } from './KeySetFilter'
import { gridColumns } from './ResultViewer'
import { drawRail, seeded } from './test-render'

// Review fix (spec 4822, "Viewer"): a key column filters by a list of its values — the console's own set filter (AG Grid's
// is Enterprise), whose values come from the distinct-values door. Other columns keep their text / number / date filters.

afterEach(() => vi.restoreAllMocks())

const t = (en: string) => ({ en, ar: en + ' (ar)' })
const col = (key: string, type: 'Text' | 'Number' | 'Date') =>
  ({ key, header: t(key), type, scale: type === 'Number' ? 3 : 0, total: '', highlightNonZero: false, group: null })
const TABLE: ReportTableSchema = {
  key: 'pos', title: t('POS'), isSummary: false, frozen: 2,
  columns: [col('store', 'Text'), col('day', 'Date'), col('payType', 'Text'), col('amount', 'Number')],
}

describe('the key-column set filter', () => {
  it('a Text key column filters by its values from the door; the other columns keep their own filters', () => {
    const load = vi.fn().mockResolvedValue(['RYD01'])
    const defs = gridColumns(TABLE, 'en', (column) => ({ key: ['v', column], load: () => load(column) }))
    const byId = Object.fromEntries(defs.map((d) => ['colId' in d ? d.colId : '', d]))

    expect(byId.store.filter).toBe(KeySetFilter)
    expect(byId.store.filterParams.valuesKey).toEqual(['v', 'store'])
    void byId.store.filterParams.loadValues()
    expect(load).toHaveBeenCalledWith('store')
    expect(byId.day.filter).toBe('agDateColumnFilter')
    expect(byId.payType.filter).toBe('agTextColumnFilter')
    expect(byId.amount.filter).toBe('agNumberColumnFilter')
    // Without the door (a caller that offers none) every column keeps its own filter.
    expect(gridColumns(TABLE, 'en')[0]).toMatchObject({ filter: 'agTextColumnFilter' })
  })

  it('the model is the picked values as the server holds them, empty cells as null; nothing picked is no filter', () => {
    const values = ['RYD01', null, 7]
    const options = keySetOptions(values, '(blank)')
    expect(options.map((o) => o.label)).toEqual(['RYD01', '(blank)', '7'])
    expect(keySetModel([options[0].value, BLANK_VALUE, '7'], values)).toEqual({ filterType: 'set', values: ['RYD01', null, 7] })
    expect(keySetModel([], values)).toBeNull()
  })

  it('draws a check box per value, the picked ones ticked, in both languages', () => {
    const client = seeded([[['v', 'store'], ['RYD01', 'JED02', null]]])
    const body = (lng: 'en' | 'ar') =>
      drawRail(
        createElement(KeySetFilterBody, {
          valuesKey: ['v', 'store'],
          loadValues: () => Promise.resolve([]),
          model: { filterType: 'set', values: ['JED02'] },
          onModelChange: () => {},
        }),
        lng,
        client,
      )
    const en = body('en')
    expect(en).toContain('data-checklist-row="RYD01"')
    expect(en).toMatch(/data-checklist-row="JED02"[^>]*data-picked="true"/)
    expect(en).toContain('(blank)')
    expect(en).toContain('1 picked')
    expect(body('ar')).toContain('(فارغ)')
  })

  it('the owner reads a column’s values through the owner’s door', async () => {
    const get = vi.spyOn(api, 'get').mockResolvedValue(['RYD01'])
    await OWNER_DOORS.values('J 1', 'pos', 'store')
    expect(get.mock.calls.map((c) => c[0])).toEqual(['Reports/Jobs/J%201/Tables/pos/Values/store'])
  })
})
