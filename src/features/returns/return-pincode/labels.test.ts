/**
 * BackOffice ticket 4541 (spec 4536 D10; contract BackOffice 4540) — the server's verdict in the page's own words: every
 * `RTP-000nn` code the contract lists maps to its own `refusal.<code>` sentence, an allowed Check reads "can issue", and a
 * code the page does not know reads "refused" with the server's message beside it — never the raw code alone.
 */
import { describe, expect, it } from 'vitest'
import { ApiError } from '@/core/api'
import { RTP_REFUSAL_CODES, refusalKey, verdictLabel, doorRefusal } from './labels'

const refused = (code: string, message = 'server says no') => new ApiError('business', message, 400, [{ errorCode: code, errorMessage: message, internalErrorCode: '' }])

describe('every RTP code in the contract has its own sentence', () => {
  it.each([
    ['RTP-00001', 'refusal.RTP-00001'],
    ['RTP-00005', 'refusal.RTP-00005'],
    ['RTP-00006', 'refusal.RTP-00006'],
    ['RTP-00007', 'refusal.RTP-00007'],
    ['RTP-00008', 'refusal.RTP-00008'],
    ['RTP-00009', 'refusal.RTP-00009'],
    ['RTP-00010', 'refusal.RTP-00010'],
    ['RTP-00011', 'refusal.RTP-00011'],
    ['RTP-00012', 'refusal.RTP-00012'],
    ['RTP-00013', 'refusal.RTP-00013'],
    ['RTP-00014', 'refusal.RTP-00014'],
    ['RTP-00015', 'refusal.RTP-00015'],
    ['RTP-00016', 'refusal.RTP-00016'],
  ])('%s → %s', (code, key) => {
    expect(refusalKey(code)).toBe(key)
  })

  it('the list is exactly the contract’s thirteen codes', () => {
    expect([...RTP_REFUSAL_CODES]).toEqual([
      'RTP-00001', 'RTP-00005', 'RTP-00006', 'RTP-00007', 'RTP-00008', 'RTP-00009',
      'RTP-00010', 'RTP-00011', 'RTP-00012', 'RTP-00013', 'RTP-00014', 'RTP-00015', 'RTP-00016',
    ])
  })

  it('an unknown, blank or missing code has no sentence of its own', () => {
    expect(refusalKey('RTP-00099')).toBeNull()
    expect(refusalKey('')).toBeNull()
    expect(refusalKey(null)).toBeNull()
  })
})

describe('the Check verdict, shown at once', () => {
  it('allowed reads "can issue", green', () => {
    expect(verdictLabel({ allowed: true, errorCode: null, message: null })).toEqual({ key: 'verdict.allowed', sev: 'ok', detail: null })
  })

  it('a known refusal reads its own sentence, with the server’s message as detail', () => {
    expect(verdictLabel({ allowed: false, errorCode: 'RTP-00008', message: 'Not sold on NewPos.' })).toEqual({
      key: 'refusal.RTP-00008',
      sev: 'bad',
      detail: 'Not sold on NewPos.',
    })
  })

  it('the store that cannot be reached is a warning, not a "no" (RTP-00010 never means not allowed)', () => {
    expect(verdictLabel({ allowed: false, errorCode: 'RTP-00010', message: 'later' }).sev).toBe('warn')
  })

  it('a store head office does not list is a "no", not "try later" (RTP-00015 will not clear by waiting)', () => {
    expect(verdictLabel({ allowed: false, errorCode: 'RTP-00015', message: 'contact support' }).sev).toBe('bad')
  })

  it('a within-time code past the window reads its own sentence (RTP-00016: an agent without after-time sees it at Check)', () => {
    expect(verdictLabel({ allowed: false, errorCode: 'RTP-00016', message: 'Past the window.' })).toEqual({
      key: 'refusal.RTP-00016',
      sev: 'bad',
      detail: 'Past the window.',
    })
  })

  it('an unknown refusal reads "refused" and keeps the server’s message', () => {
    expect(verdictLabel({ allowed: false, errorCode: 'RTP-00099', message: 'New rule.' })).toEqual({
      key: 'verdict.refused',
      sev: 'bad',
      detail: 'New rule.',
    })
  })
})

describe('a door that refuses (Load, Check or Send)', () => {
  it('a coded 400 reads its sentence, and the server’s English message verbatim as detail', () => {
    expect(doorRefusal(refused('RTP-00012', 'Invalid mobile.'))).toEqual({ key: 'refusal.RTP-00012', detail: 'Invalid mobile.' })
  })

  it('an unknown code reads "refused", keeping the message', () => {
    expect(doorRefusal(refused('RTP-00042', 'Something new.'))).toEqual({ key: 'verdict.refused', detail: 'Something new.' })
  })

  it('a bare 403 says the grant is missing (the filter refused before any handler)', () => {
    expect(doorRefusal(new ApiError('business', 'Unexpected API error (HTTP 403)', 403))).toEqual({ key: 'refusal.noRight', detail: null })
  })

  it('anything else (a fault, the network) is "failed", with whatever message it carried', () => {
    expect(doorRefusal(new ApiError('server', 'Boom', 500))).toEqual({ key: 'refusal.failed', detail: 'Boom' })
    expect(doorRefusal(new Error('bug'))).toEqual({ key: 'refusal.failed', detail: null })
  })
})
