/**
 * The duty page's tab rule (BackOffice spec 4456; F for oms 1003-1005): Store, Awaiting me, Missing and Calendar for
 * every duty viewer, Administration only for the duty administrator. `?tab=` and `?store=` live in the URL.
 * 1005 owns the proof `AdministrationTab_DutyAdminOnly` and may extend this file.
 */
import { describe, expect, it } from 'vitest'
import { permissionsOf, type ScreenKey } from '@/core/permissions'
import { dutyQueryFromParams, dutyQueryToParams, openTab, visibleTabs } from './tabs'
import { stuckCount, stuckCountQuery } from './periods-api'

const holding = (...screens: ScreenKey[]) => permissionsOf({ screens })

describe('AdministrationTab_DutyAdminOnly', () => {
  it('a duty viewer sees Store, Awaiting me, Missing and Calendar, in that order', () => {
    expect(visibleTabs(holding('StoreDuty:03'))).toEqual(['store', 'awaiting', 'missing', 'calendar'])
  })

  it('the duty administrator also sees Administration, last', () => {
    expect(visibleTabs(holding('StoreDuty:03', 'StoreDuty:02'))).toEqual([
      'store',
      'awaiting',
      'missing',
      'calendar',
      'administration',
    ])
  })

  it('the organisation editor is no duty administrator', () => {
    expect(visibleTabs(holding('StoreDuty:03', 'Organisation:02'))).not.toContain('administration')
  })

  it('a tab asked for in the URL but not visible opens Store', () => {
    const viewer = visibleTabs(holding('StoreDuty:03'))
    expect(openTab('administration', viewer)).toBe('store')
    expect(openTab('calendar', viewer)).toBe('calendar')
  })

  it('the Administration badge never asks its StoreDuty:02 door for a non-administrator', () => {
    expect(stuckCountQuery(false).enabled).toBe(false)
    expect(stuckCountQuery(true).enabled).toBe(true)
  })

  it('the badge counts the proposals stuck at the top, and shows none when nothing is stuck', () => {
    const line = { proposalId: 'x', storeCode: 'P101', kindCode: 'NORMAL', fromDate: '', toDate: '', proposedBy: '', note: '',
      addedTime: '', stepNo: 2, levelCode: 'DUTY_ADMIN', openedTime: '' }
    expect(stuckCount({ stuckAtTop: [line, { ...line, proposalId: 'y' }], weekOld: [line] })).toBe(2)
    expect(stuckCount({ stuckAtTop: [], weekOld: [line] })).toBeNull()
    expect(stuckCount(undefined)).toBeNull()
  })
})

describe('the URL query', () => {
  it('reads ?tab= and ?store=, Store being the default and an unknown tab falling back to it', () => {
    expect(dutyQueryFromParams(new URLSearchParams('tab=calendar&store=P101'))).toEqual({ tab: 'calendar', store: 'P101' })
    expect(dutyQueryFromParams(new URLSearchParams(''))).toEqual({ tab: 'store', store: null })
    expect(dutyQueryFromParams(new URLSearchParams('tab=shifts&store='))).toEqual({ tab: 'store', store: null })
  })

  it('writes no tab key for Store and no store key when none is picked', () => {
    expect(dutyQueryToParams({ tab: 'store', store: null }).toString()).toBe('')
    expect(dutyQueryToParams({ tab: 'store', store: 'P101' }).toString()).toBe('store=P101')
    expect(dutyQueryToParams({ tab: 'awaiting', store: 'P101' }).toString()).toBe('tab=awaiting&store=P101')
  })
})
