/**
 * oms 1035 review — the Order, Release and Delivery reads page through every line instead of stopping at the server's page
 * of 1000, so the order types and the extra-only lines are complete. A cap keeps a runaway read finite, and says so.
 */
import { describe, expect, it, vi } from 'vitest'
import { readAll } from './paging'

const pageOf = (total: number, from: number, size: number) => ({
  total,
  lines: Array.from({ length: Math.max(0, Math.min(size, total - from)) }, (_, i) => from + i),
})

describe('reading every page', () => {
  it('🚩 2,500 lines in pages of 1000: three reads, every line, in order', async () => {
    const fetch = vi.fn((page: number, size: number) => Promise.resolve(pageOf(2500, (page - 1) * size, size)))
    const read = await readAll(fetch, 1000, 20_000)
    expect(fetch.mock.calls.map((c) => c[0])).toEqual([1, 2, 3])
    expect(read.total).toBe(2500)
    expect(read.lines).toHaveLength(2500)
    expect(read.lines[1000]).toBe(1000)
    expect(read.lines.at(-1)).toBe(2499)
  })

  it('one page when it holds them all; none read for none', async () => {
    const fetch = vi.fn((page: number, size: number) => Promise.resolve(pageOf(7, (page - 1) * size, size)))
    expect((await readAll(fetch, 1000, 20_000)).lines).toHaveLength(7)
    expect(fetch).toHaveBeenCalledTimes(1)
    const none = vi.fn(() => Promise.resolve({ total: 0, lines: [] as number[] }))
    expect(await readAll(none, 1000, 20_000)).toEqual({ total: 0, lines: [] })
  })

  it('stops at the cap, the total still the server’s (the page says "first N of M")', async () => {
    const fetch = vi.fn((page: number, size: number) => Promise.resolve(pageOf(50_000, (page - 1) * size, size)))
    const read = await readAll(fetch, 1000, 3000)
    expect(fetch).toHaveBeenCalledTimes(3)
    expect(read).toMatchObject({ total: 50_000 })
    expect(read.lines).toHaveLength(3000)
  })

  it('a short page ends the read even if the total says more (lines removed meanwhile)', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce({ total: 2000, lines: Array.from({ length: 1000 }, (_, i) => i) })
      .mockResolvedValueOnce({ total: 2000, lines: [1000, 1001] })
    expect((await readAll(fetch, 1000, 20_000)).lines).toHaveLength(1002)
    expect(fetch).toHaveBeenCalledTimes(2)
  })
})
