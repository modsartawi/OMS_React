/**
 * BackOffice spec 4682, review R9: the new store's template picker reads the whole store master on its own door call -
 * never the page's store list, which is filtered by the search box and capped at 500. The network is stubbed at the
 * `@/core/api` boundary.
 */
import { describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), del: vi.fn() }))
vi.mock('@/core/api', async (actual) => ({ ...(await actual<typeof import('@/core/api')>()), api }))

const { storeCardApi, TEMPLATE_TAKE } = await import('./api')

describe('the new store template picker', () => {
  it('reads every store, unfiltered, past the list cap', async () => {
    api.get.mockResolvedValueOnce([])
    await storeCardApi.templates()
    expect(api.get).toHaveBeenCalledWith('StoreCardWeb/Stores', { q: '', take: TEMPLATE_TAKE })
    expect(TEMPLATE_TAKE).toBeGreaterThan(500)
  })
})
