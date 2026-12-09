/**
 * Oms 1066 (BackOffice spec 5005) — the Wasfaty area is mounted at `/wasfaty` by the router, each leaf lazy, at the
 * addresses the menu links to.
 */
import { matchRoutes, type RouteObject } from 'react-router'
import { describe, expect, it } from 'vitest'
import { WASFATY_APPROVALS_PATH, WASFATY_ERXS_PATH, WASFATY_STAFF_PATH, WASFATY_STORES_PATH } from '@/core/wasfaty/routes'
import { wasfatyRoute } from './wasfaty-routes'

const routes: RouteObject[] = [{ path: '/', children: [wasfatyRoute] }]
const leaf = (url: string) => matchRoutes(routes, url)?.at(-1)

describe('the Wasfaty routes', () => {
  it.each([
    [WASFATY_ERXS_PATH, 'erxs'],
    [WASFATY_APPROVALS_PATH, 'approvals'],
    [WASFATY_STORES_PATH, 'stores'],
    [WASFATY_STAFF_PATH, 'staff'],
  ])('%s answers, lazily', (url, path) => {
    expect(leaf(url)?.route.path).toBe(path)
    expect(typeof wasfatyRoute.children?.find((r) => r.path === path)?.lazy).toBe('function')
  })

  it('/wasfaty opens the first leaf', () => {
    expect(leaf('/wasfaty')?.route.index).toBe(true)
  })
})
