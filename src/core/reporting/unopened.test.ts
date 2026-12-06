import { beforeEach, describe, expect, it } from 'vitest'
import { useUnopenedRuns } from './unopened'

// Review fix (spec 4822, ticket 4832): a Display is marked opened the moment it is requested, so a shell read that sees
// it finish before the page draws it raises no toast; if the run moves to the background (or the page's read fails) it is
// unmarked, and the shell announces it like any background run.

beforeEach(() => useUnopenedRuns.setState({ ids: [], opened: [], count: 0 }))

describe('the unopened runs', () => {
  it('a Display requested is opened; moved to the background it is not, and the shell may count it', () => {
    const s = useUnopenedRuns.getState()
    s.markOpened('D1')
    s.add(['D1'])
    expect(useUnopenedRuns.getState().ids).toEqual([])

    useUnopenedRuns.getState().unmarkOpened('D1')
    expect(useUnopenedRuns.getState().opened).toEqual([])
    useUnopenedRuns.getState().add(['D1'])
    expect(useUnopenedRuns.getState().ids).toEqual(['D1'])
  })

  it('unmarking a run never opened changes nothing', () => {
    const before = useUnopenedRuns.getState()
    before.unmarkOpened('NOPE')
    expect(useUnopenedRuns.getState()).toBe(before)
  })
})
