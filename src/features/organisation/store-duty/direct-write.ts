/**
 * The duty administrator's direct write and end (oms 1003), pure: the form's problems before sending (mirroring the
 * server's own refusals so the button says why it is off) and the wire bodies. The server still decides; its
 * refusal reads through `./store-refusal`.
 */
import type { DutyDraftWeek } from './duty-store'
import type { DutyEndRoster, DutyKind, DutyWriteRoster } from './wire'
import { toInput } from './week'

export interface DirectWriteForm {
  kind: DutyKind
  /** yyyy-MM-dd; '' = today. */
  fromDate: string
  /** yyyy-MM-dd; TEMPORARY needs it, NORMAL has none, PERIOD lies within its period. */
  toDate: string
  reasonCode: string
  reasonNote: string
  periodId: string
  note: string
}

export const emptyDirectWrite = (): DirectWriteForm => ({
  kind: 'NORMAL',
  fromDate: '',
  toDate: '',
  reasonCode: '',
  reasonNote: '',
  periodId: '',
  note: '',
})

export type DirectWriteProblem = 'noteRequired' | 'endRequired' | 'endBeforeStart' | 'reasonRequired' | 'periodRequired'

/** The first problem a send would hit, or null. */
export function directWriteProblem(f: DirectWriteForm): DirectWriteProblem | null {
  if (f.kind === 'TEMPORARY' && f.toDate === '') return 'endRequired'
  if (f.kind !== 'NORMAL' && f.fromDate !== '' && f.toDate !== '' && f.toDate < f.fromDate) return 'endBeforeStart'
  if (f.kind === 'TEMPORARY' && f.reasonCode.trim() === '') return 'reasonRequired'
  if (f.kind === 'PERIOD' && f.periodId === '') return 'periodRequired'
  if (f.note.trim() === '') return 'noteRequired'
  return null
}

const orNull = (v: string) => (v.trim() === '' ? null : v.trim())

export function directWriteBody(storeCode: string, week: DutyDraftWeek, f: DirectWriteForm): DutyWriteRoster {
  return {
    storeCode,
    kindCode: f.kind,
    fromDate: orNull(f.fromDate),
    toDate: f.kind === 'NORMAL' ? null : orNull(f.toDate),
    reasonCode: f.kind === 'TEMPORARY' ? orNull(f.reasonCode) : null,
    reasonNote: orNull(f.reasonNote),
    periodId: f.kind === 'PERIOD' ? orNull(f.periodId) : null,
    ...week.staffing,
    days: toInput(week.days),
    note: f.note.trim(),
  }
}

export function endRosterBody(rosterId: string, lastDay: string, note: string): DutyEndRoster {
  return { rosterId, lastDay: orNull(lastDay), note: note.trim() }
}
