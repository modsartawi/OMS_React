import { describe, expect, it } from 'vitest'
import { waitingFor } from './waiting-for'
import type { DutyStepView } from './wire'

const step: DutyStepView = {
  stepNo: 1,
  levelCode: 'OPS_SENIOR',
  levelNameEn: 'Senior',
  levelNameAr: 'أول',
  stateCode: 'WAITING',
  positionId: 'pos',
  positionNameEn: 'Riyadh North',
  personId: 'p1',
  personNameEn: 'Omar Saleh',
  personNameAr: 'عمر صالح',
  capacity: 'HOLDER',
  waitingForEn: 'waiting for Omar Saleh, Senior Riyadh North',
}

describe('waitingFor builds the line from fields, not from waitingForEn', () => {
  it('English', () => {
    expect(waitingFor(step, 'en')).toEqual({ nobody: false, name: 'Omar Saleh', level: 'Senior', position: 'Riyadh North' })
  })
  it('Arabic takes the Arabic person and level names', () => {
    expect(waitingFor(step, 'ar')).toEqual({ nobody: false, name: 'عمر صالح', level: 'أول', position: 'Riyadh North' })
  })
  it('nobody up the chain', () => {
    expect(waitingFor({ ...step, personId: '', personNameEn: '', personNameAr: '' }, 'en').nobody).toBe(true)
  })
})
