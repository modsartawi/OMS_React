import { describe, expect, it } from 'vitest'
import { cancelReasonProblem, durationOf, runFlag, SLOW_AFTER_SECONDS } from './live-model'
import type { LiveJob } from './api'

// Ticket 4834: the Running reports screen tints a run amber past 30 minutes and red when its worker went silent (its
// heartbeat older than the lease), and an admin's cancel needs a reason.

const NOW = '2026-12-06T18:00:00'
const LEASE = 300

const live = (over: Partial<LiveJob>): LiveJob => ({
  jobId: 'J1',
  jobNumber: '261206-170000-001',
  kind: 'Report',
  reportKey: 'PosSapCompare',
  title: 'POS-SAP compare',
  requestedBy: 'u.one',
  status: 'Running',
  startedAs: 'Background',
  parametersJson: '{}',
  fromDate: null,
  toDate: null,
  sources: ['Replica', 'Hana'],
  addedTime: '2026-12-06T17:50:00',
  startedTime: '2026-12-06T17:55:00',
  heartbeatTime: '2026-12-06T17:59:50',
  phase: '',
  rowCount: 0,
  cancelRequested: false,
  pausedSources: [],
  ...over,
})

describe('runFlag', () => {
  it('a fresh run under 30 minutes is not flagged', () => {
    expect(runFlag(live({}), NOW, LEASE)).toBeNull()
  })

  it('amber once it has run more than 30 minutes', () => {
    expect(SLOW_AFTER_SECONDS).toBe(30 * 60)
    expect(runFlag(live({ startedTime: '2026-12-06T17:30:00' }), NOW, LEASE)).toBeNull()
    expect(runFlag(live({ startedTime: '2026-12-06T17:29:59' }), NOW, LEASE)).toBe('slow')
  })

  it('red when the heartbeat is older than the lease — red wins over amber', () => {
    expect(runFlag(live({ heartbeatTime: '2026-12-06T17:55:00' }), NOW, LEASE)).toBeNull()
    expect(runFlag(live({ heartbeatTime: '2026-12-06T17:54:59' }), NOW, LEASE)).toBe('silent')
    expect(runFlag(live({ startedTime: '2026-12-06T16:00:00', heartbeatTime: '2026-12-06T17:00:00' }), NOW, LEASE)).toBe('silent')
  })

  it('a waiting run is never flagged, however long it queued', () => {
    expect(runFlag(live({ status: 'Waiting', startedTime: null, heartbeatTime: null, addedTime: '2026-12-06T10:00:00' }), NOW, LEASE)).toBeNull()
  })
})

describe('durationOf', () => {
  it('splits seconds into hours, minutes and seconds', () => {
    expect(durationOf('2026-12-06T17:59:42', NOW)).toEqual({ h: 0, m: 0, s: 18 })
    expect(durationOf('2026-12-06T16:36:00', NOW)).toEqual({ h: 1, m: 24, s: 0 })
    expect(durationOf(null, NOW)).toBeNull()
    expect(durationOf('2026-12-06T18:00:05', NOW)).toEqual({ h: 0, m: 0, s: 0 })
  })
})

describe('cancelReasonProblem', () => {
  it('🚩 refuses an empty or blank reason', () => {
    expect(cancelReasonProblem('')).toBe('required')
    expect(cancelReasonProblem('   \n ')).toBe('required')
    expect(cancelReasonProblem('Month-end close')).toBeNull()
  })
})
