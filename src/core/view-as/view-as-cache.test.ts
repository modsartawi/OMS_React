/**
 * Spec 4457 (ticket 4561 review): the person viewed lives in the query hash AND in the request header. The two must
 * agree for every live query, not only for the components that happen to re-render when the curator enters view-as.
 */
import { QueryClient, QueryObserver, hashKey } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { keepsViewAs, leaveViewAsOffItsPages, useViewAs, viewAsQueryKeyHashFn, rekeyQueriesOnViewAsChange } from './index'

const PERSON = { id: 'u-fatima', name: 'Fatima Al-Harbi' }
const PANEL = ['analytics', 'query', { itemId: 'R1', revision: 3, panelId: 'p1', values: {} }]

const appClient = () => new QueryClient({ defaultOptions: { queries: { queryKeyHashFn: viewAsQueryKeyHashFn, retry: false } } })

/** The person the request door would send right now (`@/core/api` reads the store at send time). */
const sentAs = () => useViewAs.getState().person?.id ?? null

afterEach(() => useViewAs.getState().leave())

describe('a live query follows the person viewed (F1, F6)', () => {
  it("a report panel that is not re-rendered is re-asked as the person, and a later refetch never lands in the curator's entry", async () => {
    const client = appClient()
    const stop = rekeyQueriesOnViewAsChange(client)
    const queryFn = vi.fn(async () => ({ sales: sentAs() === null ? 90000 : 1200 }))
    // A memo'd ReportPanel: its observer is built once, as the curator, and its options are never set again.
    const panel = new QueryObserver(client, { queryKey: PANEL, queryFn })
    const unwatch = panel.subscribe(() => {})
    await vi.waitFor(() => expect(panel.getCurrentResult().data).toEqual({ sales: 90000 }))

    useViewAs.getState().enter(PERSON)
    await vi.waitFor(() => expect(panel.getCurrentResult().data).toEqual({ sales: 1200 }))
    await panel.refetch()

    useViewAs.getState().leave()
    // The curator's own entry holds the curator's own answer: hers never landed under his key.
    expect(client.getQueryData(PANEL)).toEqual({ sales: 90000 })
    unwatch()
    stop()
  })

  it("a board's item query is asked again as the person, so a board not shared with her shows her refusal", async () => {
    const client = appClient()
    const stop = rekeyQueriesOnViewAsChange(client)
    const refusal = new Error('ANALYTICS-404 not shared with you')
    const queryFn = vi.fn(async () => {
      if (sentAs() !== null) throw refusal
      return { id: 'B1', kind: 'board' }
    })
    const item = new QueryObserver(client, { queryKey: ['analytics', 'item', 'B1'], queryFn })
    const unwatch = item.subscribe(() => {})
    await vi.waitFor(() => expect(item.getCurrentResult().data).toEqual({ id: 'B1', kind: 'board' }))

    useViewAs.getState().enter(PERSON)
    await vi.waitFor(() => expect(item.getCurrentResult().error).toBe(refusal))
    expect(item.getCurrentResult().data).toBeUndefined()
    unwatch()
    stop()
  })
})

describe('the person is in the hash of the viewed doors only (F5)', () => {
  it("an orders query keeps TanStack's own hash while viewing as: only analytics and copilot answers are the person's", () => {
    useViewAs.getState().enter(PERSON)
    expect(viewAsQueryKeyHashFn(['orders', { page: 1 }])).toBe(hashKey(['orders', { page: 1 }]))
    expect(viewAsQueryKeyHashFn(['command-center', 'home'])).toBe(hashKey(['command-center', 'home']))
    expect(viewAsQueryKeyHashFn(PANEL)).not.toBe(hashKey(PANEL))
    expect(viewAsQueryKeyHashFn(['copilot', 'steps', 'r1'])).not.toBe(hashKey(['copilot', 'steps', 'r1']))
  })
})

describe('view-as lives on the pages that show it (F2)', () => {
  it('a board, a report and the copilot page keep view-as; every other page ends it', () => {
    expect(keepsViewAs('/analytics/board/B1')).toBe(true)
    expect(keepsViewAs('/analytics/report/R1')).toBe(true)
    expect(keepsViewAs('/copilot')).toBe(true)
    // No bar there, and pin, history, tier and save on offer: never as anyone else.
    for (const page of ['/analytics', '/analytics/view/V1', '/analytics/new', '/analytics/catalog', '/analytics/board/B1/edit', '/analytics/report/R1/edit', '/analytics/report/R1/runs', '/copilot/me', '/orders']) {
      expect(keepsViewAs(page), page).toBe(false)
    }
  })

  it('opening a view from a board while viewing as returns the curator to their own view', () => {
    useViewAs.getState().enter(PERSON)
    leaveViewAsOffItsPages('/analytics/board/B1')
    expect(useViewAs.getState().person).toEqual(PERSON)
    leaveViewAsOffItsPages('/analytics/view/V1')
    expect(useViewAs.getState().person).toBeNull()
  })
})
