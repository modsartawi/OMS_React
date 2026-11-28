import { describe, expect, it } from 'vitest'
import * as storeApi from './api'
import * as proposalsApi from './proposals-api'

// Review of spec 4456: `StoreDutyWeb/Periods/Coming` was read by two queries with two keys, so one door was cached
// twice and a period write refreshed only one of them. It is read through `./api` alone.

describe('the coming-periods door is cached once', () => {
  it('only ./api offers a coming-periods query', () => {
    expect('comingPeriodsQuery' in proposalsApi).toBe(false)
    expect('coming' in proposalsApi.storeDutyProposalsApi).toBe(false)
  })

  it("its key sits under the page's store-duty prefix, which a period write invalidates", () => {
    expect(storeApi.comingPeriodsQuery('S1').queryKey.slice(0, 2)).toEqual(['store-duty', 'store'])
  })
})
