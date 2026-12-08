/**
 * oms 1062 (BackOffice spec 4966 / 4968) — the checklist master's pure rules: one edit makes one change carrying only what
 * changed (a field left out is left as it is), an add carries everything, nothing changed sends nothing; the levels as the
 * server writes them; and the versions list says which version a change made.
 */
import { describe, expect, it } from 'vitest'
import type { FvChecklistItem, FvChecklistSection, FvChecklistVersion } from '@/core/models/field-visits'
import { itemChangeOf, itemDraftOf, levelsOf, levelsText, sectionChangeOf, sectionDraftOf, versionRows } from './checklist'

const item = (over: Partial<FvChecklistItem> = {}): FvChecklistItem => ({
  itemKey: 'I1', sectionKey: 'S1', sortOrder: 2, textEn: 'Fridge 2-8 °C', textAr: 'الثلاجة 2-8', isCompulsory: false, levels: '', maxScore: 5,
  isRetired: false, oldId: '', ...over,
})
const section = (over: Partial<FvChecklistSection> = {}): FvChecklistSection => ({
  sectionKey: 'S1', sortOrder: 1, nameEn: 'Cold chain', nameAr: 'سلسلة التبريد', isRetired: false, oldId: '', items: [], ...over,
})
const version = (number: number, over: Partial<FvChecklistVersion> = {}): FvChecklistVersion => ({
  versionId: `CV${number}`, checklistCode: 'STORE', number, isCurrent: false, source: 'EDIT', note: '', createdBy: 'ops1',
  createdTime: '2026-12-08T10:00:00', sections: [], ...over,
})

describe('an item edit', () => {
  it('🚩 sends only what changed', () => {
    const draft = { ...itemDraftOf(item()), textAr: 'ثلاجة الأدوية بين 2 و 8', isCompulsory: true }
    expect(itemChangeOf(item(), draft)).toEqual({ itemKey: 'I1', textAr: 'ثلاجة الأدوية بين 2 و 8', isCompulsory: true })
  })

  it('nothing changed (blanks around words ignored) sends nothing', () => {
    expect(itemChangeOf(item(), { ...itemDraftOf(item()), textEn: '  Fridge 2-8 °C ' })).toBeNull()
  })

  it('a move to another section, a new place, levels and retiring', () => {
    const draft = { ...itemDraftOf(item()), sectionKey: 'S2', sortOrder: 1, levels: ['SUPERVISOR', 'SENIOR'], isRetired: true }
    expect(itemChangeOf(item(), draft)).toEqual({ itemKey: 'I1', sectionKey: 'S2', sortOrder: 1, levels: 'SUPERVISOR;SENIOR', isRetired: true })
  })

  it('an add carries every field, with no key', () => {
    const draft = { ...itemDraftOf(null, 'S2'), textEn: 'No expired item', textAr: 'لا صنف منتهي', isCompulsory: true }
    expect(itemChangeOf(null, draft)).toEqual({
      itemKey: '', sectionKey: 'S2', textEn: 'No expired item', textAr: 'لا صنف منتهي', isCompulsory: true, levels: '', isRetired: false,
    })
  })
})

describe('a section edit', () => {
  it('sends only what changed; an add carries its names', () => {
    expect(sectionChangeOf(section(), { ...sectionDraftOf(section()), nameEn: 'Cold chain storage' })).toEqual({ sectionKey: 'S1', nameEn: 'Cold chain storage' })
    expect(sectionChangeOf(section(), sectionDraftOf(section()))).toBeNull()
    expect(sectionChangeOf(null, { ...sectionDraftOf(null), nameEn: 'Front shop', nameAr: 'واجهة الصيدلية' })).toEqual({
      sectionKey: '', nameEn: 'Front shop', nameAr: 'واجهة الصيدلية', isRetired: false,
    })
  })
})

describe('levels', () => {
  it('read and written in the server’s order, `;`-separated; none = every level', () => {
    expect(levelsOf('senior; supervisor')).toEqual(['SUPERVISOR', 'SENIOR'])
    expect(levelsOf('')).toEqual([])
    expect(levelsText(['DIRECTOR', 'SUPERVISOR'])).toBe('SUPERVISOR;DIRECTOR')
  })
})

describe('the versions list', () => {
  it('🚩 marks the version the change made, the current one and the one shown', () => {
    const rows = versionRows([version(3, { isCurrent: true }), version(2), version(1, { source: 'SEED' })], 'CV3', 'CV2')
    expect(rows.map((r) => [r.version.number, r.made, r.current, r.shown])).toEqual([
      [3, true, true, false],
      [2, false, false, true],
      [1, false, false, false],
    ])
  })
})
