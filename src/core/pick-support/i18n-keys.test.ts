/**
 * The `pick-support` namespace ships English and Arabic together (spec 5019; oms 1077, 1078): the Arabic file mirrors
 * the English keys exactly, and every key kind and history source the code reads has its words.
 */
import { describe, expect, it } from 'vitest'
import en from '@/locales/en/pick-support.json'
import ar from '@/locales/ar/pick-support.json'
import { PICK_SUPPORT_HISTORY_SOURCES, PICK_SUPPORT_KEY_KINDS, PICK_SUPPORT_SHAPES } from '@/core/models/pick-support'
import { PICK_SUPPORT_REPAIRS } from './repair'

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

  it('every shape has its label, every repair its words, every refusal reason and paste problem its sentence (oms 1074-1076)', () => {
    const keys = new Set(leaves(en))
    const wanted = [
      ...PICK_SUPPORT_SHAPES.map((s) => `shapeLabel.${s}`),
      'shapeExplain.DELIVERED_NOT_INVOICED',
      ...PICK_SUPPORT_REPAIRS.flatMap((r) => [`repair.${r.id}.label`, `repair.${r.id}.hint`, `repair.${r.id}.title`]),
      // Transcribed from repair.ts / swap-paste.ts, so a new reason without words fails here.
      ...['sourceNotCovered', 'notEnded', 'otherEnd', 'notLive', 'noUnits', 'consumed', 'noSerial', 'allWaived', 'notComplete', 'notApproval'].map(
        (w) => `repair.why.${w}`,
      ),
      ...PICK_SUPPORT_REPAIRS.map((r) => `repair.${r.id}.what`),
      ...['otherGtin', 'otherSerial'].map((p) => `waiver.problem.${p}`),
      ...['notGs1', 'unknownAi', 'separatorLost', 'gtinCheck', 'gtinDigits', 'noGtin', 'noSerial', 'noLot', 'noExpiry', 'badExpiry', 'expired', 'charset', 'tooLong', 'otherGtin'].map(
        (p) => `swap.problem.${p}`,
      ),
    ]
    expect(wanted.filter((k) => !keys.has(k))).toEqual([])
  })
})
