import { describe, expect, it } from 'vitest'
import { ApiError } from '@/core/api'
import en from '@/locales/en/hierarchy-board.json'
import ar from '@/locales/ar/hierarchy-board.json'
import { REASON_CODES } from './reasons'
import { ORG_REFUSAL_CODES, ORG_WARNING_CODES, orgRefusal, serverSide, warningKey } from './refusals'

// Ticket 1002: refusals arrive as one "EN / AR" string with an `Org…` code; the board words each known code itself in
// EN and AR, keeps the server's side as the fallback, and words the preview warnings and the reason catalogue.

const at = (locale: unknown, key: string) =>
  key.split('.').reduce<unknown>((n, part) => (n as Record<string, unknown> | undefined)?.[part], locale)

const refusal = (code: string, message: string, status = 400) =>
  new ApiError('business', message, status, [{ errorCode: code, errorMessage: message, internalErrorCode: '' }])

describe('organisation refusals', () => {
  it.each([
    ['en', en],
    ['ar', ar],
  ])('%s: every refusal, warning and reason the board words has a key', (_, locale) => {
    const keys = [
      ...ORG_REFUSAL_CODES.map((c) => `dialog.refusal.${c}`),
      ...ORG_WARNING_CODES.map((c) => `dialog.warning.${c}`),
      ...REASON_CODES.map((c) => `dialog.reasonCode.${c}`),
    ]
    expect(keys.filter((k) => typeof at(locale, k) !== 'string')).toEqual([])
  })

  it('a reason code fits the server\'s 30 characters', () => {
    for (const c of REASON_CODES) expect([c, c.length <= 30]).toEqual([c, true])
  })

  it('a known code takes its own key; an unknown one keeps the server text; a stale one asks for a refetch', () => {
    expect(orgRefusal(refusal('OrgNameTaken', 'Name taken / الاسم مأخوذ'))).toMatchObject({ kind: 'refused', labelKey: 'dialog.refusal.OrgNameTaken', stale: false })
    expect(orgRefusal(refusal('OrgPositionHeld', 'x / س'))).toMatchObject({ stale: true })
    expect(orgRefusal(refusal('OrgSomethingNew', 'New / جديد'))).toMatchObject({ kind: 'refused', labelKey: null, message: 'New / جديد' })
    expect(warningKey('OrgActingPerson')).toBe('dialog.warning.OrgActingPerson')
    expect(warningKey('OrgOther')).toBeNull()
  })

  it('a bare 403 is the grant not held; a failure without a code is "failed"', () => {
    expect(orgRefusal(new ApiError('auth', 'Forbidden', 403, []))).toEqual({ kind: 'notGranted' })
    expect(orgRefusal(new ApiError('network', 'Network down', 0, []))).toEqual({ kind: 'failed', message: 'Network down' })
  })

  it('serverSide keeps the reader\'s side of "English / Arabic", and a slash inside the English survives', () => {
    expect(serverSide('Overlaps cover 2026-12-01 / 2026-12-09 of Sami / يتداخل مع إنابة سامي', 'en')).toBe('Overlaps cover 2026-12-01 / 2026-12-09 of Sami')
    expect(serverSide('Overlaps / يتداخل', 'ar')).toBe('يتداخل')
    expect(serverSide('No Arabic side / here', 'ar')).toBe('No Arabic side / here')
    expect(serverSide('Plain', 'en')).toBe('Plain')
  })

  it('serverSide splits where the Arabic side begins, so a slash inside the Arabic survives too', () => {
    const msg = 'Overlaps 2026-12-01 / 2026-12-09 / يتداخل مع الفترة 2026-12-01 / 2026-12-09'
    expect(serverSide(msg, 'en')).toBe('Overlaps 2026-12-01 / 2026-12-09')
    expect(serverSide(msg, 'ar')).toBe('يتداخل مع الفترة 2026-12-01 / 2026-12-09')
    // An Arabic side that opens with a number still begins at its first strong letter.
    expect(serverSide('Store 1001 is closed / 1001 مغلق', 'ar')).toBe('1001 مغلق')
  })
})
