/**
 * oms 946 — `command-center` ships English and Arabic together (the page switches between them, spec 4165 story 7): the
 * Arabic mirrors the English keys exactly, and every key the page builds from data (a section, a run state, a language)
 * and the gate's sentences exist in both.
 */
import { describe, expect, it } from 'vitest'
import en from '@/locales/en/command-center.json'
import ar from '@/locales/ar/command-center.json'
import { CC_AVAILABILITY_CAUSES, CC_LANGS, CC_SUPPLY_CARD_FIGURES, CC_SUPPLY_CARDS, CC_RUN_STATES, CC_SECTION_KEYS, CC_SUPPLY_REASONS, CC_SUPPLY_SERIES_BY } from '@/core/models/command-center'
import { hasLocaleKey } from '@/core/test/locale'
import { CLUSTER_ALERT_TABS } from '@/core/command-center-routes'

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
      // 1044: the supply room's menu leaf, the reasons, the line's groups and the tables the page builds from data.
      'menu.supply',
      ...CC_SUPPLY_REASONS.map((r) => `supply.reason.${r}`),
      ...CC_SUPPLY_SERIES_BY.filter((b) => b !== 'chain').map((b) => `supply.line.group.${b}`),
      ...['region', 'category'].flatMap((b) => [`supply.table.title.${b}`, `supply.table.caption.${b}`, `supply.table.${b}`]),
      ...['linesShare', 'unitsShare', 'asked', 'notSent', 'pending'].map((h) => `supply.table.${h}`),
      // 1045: the owed tables by subject, and every card's title and figures.
      ...['warehouse', 'region', 'category'].flatMap((b) => [`supply.owed.by.${b}`, `supply.owed.caption.${b}`, `supply.owed.head.${b}`]),
      ...CC_SUPPLY_CARDS.flatMap((c) => [`supply.card.${c}.title`, ...CC_SUPPLY_CARD_FIGURES[c].map((f) => `supply.card.${c}.${f}`)]),
      // 1042: the Range group, the cluster alerts tabs, tiles, directions, columns and gate the page builds from data.
      'menu.range',
      'menu.clusterAlerts',
      ...CLUSTER_ALERT_TABS.map((k) => `clusterAlerts.tab.${k}`),
      ...['open', 'upWorth', 'downStock', 'accepted', 'brokenSteps'].map((k) => `clusterAlerts.tile.${k}`),
      ...['up', 'down'].map((k) => `clusterAlerts.direction.${k}`),
      ...['store', 'cluster', 'proposal', 'reason', 'worth', 'effect', 'weeks', 'acceptedBy', 'acceptedAt', 'daysWaiting', 'applied', 'result', 'change', 'peers'].map(
        (k) => `clusterAlerts.col.${k}`,
      ),
      ...gate.map((g) => `clusterAlerts.access.${g}`),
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
    // 1044, 1045: the supply page's title and menu leaf (the help article names them). Spec 4765: "The name is Supply".
    expect(ar.supply.title).toBe('التوريد')
    expect(ar.menu.supply).toBe('التوريد')
    expect(en.supply.title).toBe('Supply')
    expect(en.menu.supply).toBe('Supply')
    for (const reason of CC_SUPPLY_REASONS) expect(ar.supply.reason[reason]).toMatch(/[؀-ۿ]/)
  })
})
