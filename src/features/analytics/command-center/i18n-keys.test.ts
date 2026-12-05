/**
 * oms 946 — `command-center` ships English and Arabic together (the page switches between them, spec 4165 story 7): the
 * Arabic mirrors the English keys exactly, and every key the page builds from data (a section, a run state, a language)
 * and the gate's sentences exist in both.
 */
import { describe, expect, it } from 'vitest'
import en from '@/locales/en/command-center.json'
import ar from '@/locales/ar/command-center.json'
import { CC_AVAILABILITY_CAUSES, CC_LANGS, CC_RUN_STATES, CC_SECTION_KEYS } from '@/core/models/command-center'
import { hasLocaleKey } from '@/core/test/locale'

const leaves = (node: unknown, prefix = ''): string[] =>
  typeof node !== 'object' || node === null ? [prefix] : Object.entries(node).flatMap(([k, v]) => leaves(v, prefix ? `${prefix}.${k}` : k))

describe('command-center — en and ar', () => {
  it('mirror each other', () => {
    expect(leaves(ar).sort()).toEqual(leaves(en).sort())
  })

  it.each([en, ar])('hold every key the page builds', (locale) => {
    const gate = ['checking', 'deniedTitle', 'deniedHint', 'unreachableTitle', 'unreachableHint']
    const keys = [
      ...CC_SECTION_KEYS.map((k) => `brief.section.${k}`),
      ...CC_RUN_STATES.map((s) => `status.state.${s}`),
      ...CC_LANGS.map((l) => `lang.${l}`),
      ...gate.map((g) => `access.${g}`),
      'menu.commandCenter',
      // 1016: the availability causes and the cluster-fit counts the page builds from data.
      ...CC_AVAILABILITY_CAUSES.map((c) => `availability.cause.${c}`),
      ...['fit', 'under', 'over', 'tooFewDays', 'moveUpWorth'].map((k) => `cluster.count.${k}`),
      ...['category', 'chain', 'region'].map((k) => `availability.subject.${k}`),
      // 1046: the price index's words built from data (a tone, a line state, a column) and "My categories".
      'menu.myCategories',
      ...['dearer', 'level', 'cheaper'].map((k) => `priceIndex.tone.${k}`),
      ...['too-few', 'not-available'].map((k) => `priceIndex.state.${k}`),
      ...['competitor', 'shelf', 'paid', 'shelfWeek', 'paidWeek', 'change', 'items', 'coverage'].map((k) => `priceIndex.column.${k}`),
      ...['category', 'competitor', 'paid', 'change', 'coverage', 'priceAlerts', 'clusterAlerts'].map((k) => `myCategories.column.${k}`),
      ...['me', 'other', 'none'].flatMap((k) => [`myCategories.whose.${k}`, `myCategories.empty.${k}`]),
    ]
    for (const key of keys) expect([key, hasLocaleKey(locale, key)]).toEqual([key, true])
  })

  it('the Arabic is Arabic, not English left in place', () => {
    expect(ar.brief.notAvailable).toMatch(/[؀-ۿ]/)
    expect(ar.brief.more).toMatch(/[؀-ۿ]/)
    expect(ar.title).toMatch(/[؀-ۿ]/)
    // 1016: the help's terms (ملاءمة العنقود، عنقود الفرع، ملائم، عنقوده أضيق/أعمق من مبيعاته).
    expect(ar.cluster.title).toBe('ملاءمة العنقود')
    expect(ar.cluster.cluster).toContain('عنقود الفرع')
    expect(ar.cluster.count.fit).toBe('ملائم')
    expect(ar.cluster.count.under).toBe('عنقوده أضيق من مبيعاته')
    expect(ar.cluster.count.over).toBe('عنقوده أعمق من مبيعاته')
    // 1046: the page title and menu leaf (the help article names them), and the tone words in Arabic.
    expect(en.myCategories.title).toBe('My categories')
    expect(en.menu.myCategories).toBe('My categories')
    expect(ar.myCategories.title).toBe('فئاتي')
    expect(ar.menu.myCategories).toBe('فئاتي')
    for (const tone of Object.values(ar.priceIndex.tone)) expect(tone).toMatch(/[؀-ۿ]/)
  })
})
