import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from '@/core/api'
import { AUDIT_DOORS } from './api'

// Review fix (spec 4822): the auditor's viewer reads a key column's values (the set filter) through the audit door.

afterEach(() => vi.restoreAllMocks())

describe('the auditor’s doors', () => {
  it('read a column’s values through the audit door', async () => {
    const get = vi.spyOn(api, 'get').mockResolvedValue(['RYD01'])
    await AUDIT_DOORS.values('J 1', 'pos', 'store')
    expect(get.mock.calls.map((c) => c[0])).toEqual(['Reports/Audit/Jobs/J%201/Tables/pos/Values/store'])
  })
})
