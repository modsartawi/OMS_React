/**
 * The approval chain per roster kind (oms 1005, BackOffice spec 4456; `DS/DutyChainSettings.cs:58-80`): a list of
 * Operations levels, stored nearest first by LevelRank descending (Supervisor 4, Senior 3, District 2, Director 1);
 * empty = every proposal of the kind applies at once; each kind edited on its own.
 */
import { describe, expect, it } from 'vitest'
import { appliesAtOnce, chainBodies, chainDraft, orderNearestFirst, toggleLevel } from './chain'
import type { DutyChainView } from './wire'

const view = (kindCode: DutyChainView['kindCode'], levelCodes: string[]): DutyChainView => ({
  kindCode,
  levelCodes,
  updatedBy: '',
  updatedTime: '',
})

const seed = [view('NORMAL', ['OPS_SENIOR']), view('PERIOD', ['OPS_SENIOR']), view('TEMPORARY', ['OPS_SENIOR'])]

describe('ChainSettings_EditLevelsPerKind', () => {
  it('starts from the server, one list per kind', () => {
    expect(chainDraft(seed)).toEqual({ NORMAL: ['OPS_SENIOR'], PERIOD: ['OPS_SENIOR'], TEMPORARY: ['OPS_SENIOR'] })
  })

  it('a kind the server left out reads as the seed chain', () => {
    expect(chainDraft([view('NORMAL', [])])).toEqual({ NORMAL: [], PERIOD: ['OPS_SENIOR'], TEMPORARY: ['OPS_SENIOR'] })
  })

  it('ticking a level adds it in the server order, nearest first', () => {
    const draft = toggleLevel(chainDraft(seed), 'NORMAL', 'OPS_DIRECTOR')
    expect(draft.NORMAL).toEqual(['OPS_SENIOR', 'OPS_DIRECTOR'])
    expect(toggleLevel(draft, 'NORMAL', 'OPS_DISTRICT').NORMAL).toEqual(['OPS_SENIOR', 'OPS_DISTRICT', 'OPS_DIRECTOR'])
  })

  it('orders like the server: by rank descending, whatever order the levels were ticked in', () => {
    expect(orderNearestFirst(['OPS_DIRECTOR', 'OPS_SUPERVISOR', 'OPS_DISTRICT', 'OPS_SENIOR'])).toEqual([
      'OPS_SUPERVISOR',
      'OPS_SENIOR',
      'OPS_DISTRICT',
      'OPS_DIRECTOR',
    ])
  })

  it('ticking a held level clears it; an empty chain applies at once', () => {
    const draft = toggleLevel(chainDraft(seed), 'TEMPORARY', 'OPS_SENIOR')
    expect(draft.TEMPORARY).toEqual([])
    expect(appliesAtOnce(draft.TEMPORARY)).toBe(true)
    expect(appliesAtOnce(draft.NORMAL)).toBe(false)
  })

  it('each kind is independent: editing one leaves the others', () => {
    const draft = toggleLevel(chainDraft(seed), 'PERIOD', 'OPS_DISTRICT')
    expect(draft.NORMAL).toEqual(['OPS_SENIOR'])
    expect(draft.TEMPORARY).toEqual(['OPS_SENIOR'])
    expect(draft.PERIOD).toEqual(['OPS_SENIOR', 'OPS_DISTRICT'])
  })

  it('saving sends one body per changed kind only', () => {
    const draft = toggleLevel(toggleLevel(chainDraft(seed), 'PERIOD', 'OPS_DISTRICT'), 'TEMPORARY', 'OPS_SENIOR')
    expect(chainBodies(draft, seed)).toEqual([
      { kindCode: 'PERIOD', levelCodes: ['OPS_SENIOR', 'OPS_DISTRICT'] },
      { kindCode: 'TEMPORARY', levelCodes: [] },
    ])
    expect(chainBodies(chainDraft(seed), seed)).toEqual([])
  })
})
