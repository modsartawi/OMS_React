/**
 * The `pick-support` namespace ships English and Arabic together (spec 5019; oms 1071, 1072): the Arabic file mirrors
 * the English keys exactly, and every key kind and history source the code reads has its words.
 */
import { describe, expect, it } from 'vitest'
import en from '@/locales/en/pick-support.json'
import ar from '@/locales/ar/pick-support.json'
import { PICK_SUPPORT_HISTORY_SOURCES, PICK_SUPPORT_KEY_KINDS } from '@/core/models/pick-support'

function leaves(node: unknown, prefix = ''): string[] {
  if (typeof node !== 'object' || node === null) return [prefix]
  return Object.entries(node).flatMap(([k, v]) => leaves(v, prefix ? `${prefix}.${k}` : k))
}

describe('pick-support locales', () => {
  it('Arabic mirrors English key for key', () => {
    expect(leaves(ar).sort()).toEqual(leaves(en).sort())
  })

  it('every key kind and history source has its words in both', () => {
    const keys = new Set(leaves(en))
    const wanted = [
      ...PICK_SUPPORT_KEY_KINDS.map((k) => `keyKind.${k}`),
      ...PICK_SUPPORT_HISTORY_SOURCES.map((s) => `origin.${s}`),
    ]
    expect(wanted.filter((k) => !keys.has(k))).toEqual([])
  })
})
