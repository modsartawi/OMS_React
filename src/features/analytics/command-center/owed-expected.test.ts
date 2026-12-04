/**
 * oms 1021 (BackOffice 4723): where `DemandPlanning:SupplyAhead:Promise` is on, the store profile's Items owed section
 * carries two more columns, `expectedOn` (yyyy-MM-dd or '') and `expectedStatus` (a code). The page shows the server's
 * labels ("Expected on" / "متوقع في") and the status in words, never the code, and never as a promise.
 */
import { describe, expect, it } from 'vitest'
import i18n from '@/core/i18n'
import type { CcLang, CcProfileSection } from '@/core/models/command-center'
import { storeSectionView } from './profile-table'

const owed = (): CcProfileSection =>
  ({
    key: 'owed',
    title: { en: 'Items owed', ar: 'الأصناف المستحقة' },
    sheet: 'Items owed',
    note: null,
    state: 'ok',
    columns: [
      { key: 'day', label: { en: 'Day', ar: 'اليوم' }, unit: 'text' },
      { key: 'item', label: { en: 'Item', ar: 'الصنف' }, unit: 'text' },
      { key: 'qty', label: { en: 'Units', ar: 'الوحدات' }, unit: 'number' },
      {
        key: 'expectedOn',
        label: { en: 'Expected on', ar: 'متوقع في' },
        unit: 'text',
      },
      {
        key: 'expectedStatus',
        label: { en: 'Expected', ar: 'المتوقع' },
        unit: 'text',
      },
    ],
    rows: [
      {
        day: '2026-12-02',
        item: '470035',
        qty: 12,
        expectedOn: '2026-12-09',
        expectedStatus: 'Expected',
      },
      {
        day: '2026-12-02',
        item: '470036',
        qty: 4,
        expectedOn: '',
        expectedStatus: 'NoDeliveryExpected',
      },
      {
        day: '2026-12-01',
        item: '470037',
        qty: 6,
        expectedOn: '',
        expectedStatus: 'NotCovered',
      },
      {
        day: '2026-12-01',
        item: '470038',
        qty: 1,
        expectedOn: '',
        expectedStatus: '',
      },
    ],
  }) as unknown as CcProfileSection

const view = (lang: CcLang) => storeSectionView(owed(), lang, i18n.getFixedT(lang, 'command-center'))

describe('the store profile — items owed with their expected date', () => {
  it('the expected-on column is shown with the server label, the date as sent', () => {
    const en = view('en')
    expect(en.columns.map((c) => c.label)).toContain('Expected on')
    expect(en.rows[0].cells.expectedOn).toBe('2026-12-09')
    expect(view('ar').columns.map((c) => c.label)).toContain('متوقع في')
  })

  it('the status in words in the page language, never the code', () => {
    expect(view('en').rows.map((r) => r.cells.expectedStatus)).toEqual(['Expected', 'No delivery expected', 'Not within 4 weeks', ''])
    const ar = view('ar').rows.map((r) => r.cells.expectedStatus)
    expect(ar.slice(0, 3).every((s) => /[؀-ۿ]/.test(s))).toBe(true)
  })

  it('never worded as a promise or a due date', () => {
    for (const lang of ['en', 'ar'] as const)
      for (const r of view(lang).rows) expect(r.cells.expectedStatus).not.toMatch(/promis|\bdue\b|commit|وعد|مستحق|التزام/i)
  })

  it('another section keeps a cell named expectedStatus as the server sent it', () => {
    const other = { ...owed(), key: 'products' } as CcProfileSection
    expect(storeSectionView(other, 'en', i18n.getFixedT('en', 'command-center')).rows[1].cells.expectedStatus).toBe('NoDeliveryExpected')
  })
})
