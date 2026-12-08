/**
 * oms 914 (BackOffice spec 4002): the REAL `MENU` through the real `resolveMenu`, answered by the one permissions
 * answer. Pending hides every gated leaf and is not settled; an error hides every gated leaf and is settled; an
 * ADMIN-shaped answer (every two-field key, no three-field Attachments key — the engine's rule, brief 3995) shows every
 * leaf, and every leaf is gated.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { SCREEN_KEYS, permissionsFromQuery, permissionsOf } from '@/core/permissions'
import { MENU, type ShellMenuItem } from './menu-model'
import { isGated, resolveMenu } from './useVisibleMenu'

const leaves = (items: ShellMenuItem[]): ShellMenuItem[] => items.flatMap((i) => (i.items ? leaves(i.items) : [i]))
const gatedLeaves = (items: ShellMenuItem[], above = false): ShellMenuItem[] =>
  items.flatMap((i) => {
    const gated = above || isGated(i)
    return i.items ? gatedLeaves(i.items, gated) : gated ? [i] : []
  })
const labels = (items: ShellMenuItem[]): string[] => leaves(items).map((i) => i.labelKey)

/** ADMIN on a host with every extra on (the extras are host facts, not grants). */
const HOST_ON = {
  fileServerReady: true,
  notificationCenterOn: true,
  commandCenterOn: true,
  nphiesContractVersion: '1.3',
  canManageRoles: true,
  canManageUsers: true,
}
const ADMIN = permissionsOf({ screens: [...SCREEN_KEYS], extras: HOST_ON })
const offered = () => true

describe('the real MENU over the one permissions answer', () => {
  // A build with every page rolled out (BackOffice 4509: Promotion performance waits for its switch until 4519; oms 1059:
  // Shoppers waits for `VITE_SHOPPERS`).
  beforeAll(() => {
    vi.stubEnv('VITE_PROMOTION_PERFORMANCE', 'on')
    vi.stubEnv('VITE_SHOPPERS', 'on')
  })
  afterAll(() => vi.unstubAllEnvs())

  it('every leaf is gated (an ungated one would need a reason)', () => {
    const ungated = leaves(MENU).filter((l) => !gatedLeaves(MENU).includes(l))
    expect(ungated.map((l) => l.labelKey)).toEqual([])
  })

  it('pending ⇒ every gated leaf hidden, and not settled', () => {
    const r = resolveMenu(MENU, permissionsFromQuery({ isPending: true, isError: false, data: undefined }), offered)
    expect(r.settled).toBe(false)
    expect(r.items).toEqual([])
  })

  it('error ⇒ every gated leaf hidden, settled', () => {
    const r = resolveMenu(MENU, permissionsFromQuery({ isPending: false, isError: true, data: undefined }), offered)
    expect(r.settled).toBe(true)
    expect(r.items).toEqual([])
  })

  it('no grants ⇒ an empty, settled menu', () => {
    const r = resolveMenu(MENU, permissionsOf({ screens: [] }), offered)
    expect(r.settled).toBe(true)
    expect(r.items).toEqual([])
  })

  it('an ADMIN-shaped answer ⇒ every leaf', () => {
    expect(labels(resolveMenu(MENU, ADMIN, offered).items)).toEqual(labels(MENU))
  })

  it("…but My schedules (886), the Reporting console (4830), My reports & exports (4831), Visit a store (1061) and the field visits desktop leaves (1062) still wait for their doors to offer them", () => {
    const shown = labels(resolveMenu(MENU, ADMIN).items)
    expect(labels(MENU).filter((l) => !shown.includes(l))).toEqual([
      'field-visits:menu.visit',
      'field-visits:menu.plan',
      'field-visits:menu.area',
      'field-visits:menu.store',
      'field-visits:menu.checklist',
      'reporting-console:menu.console',
      'my-reports:menu.myRuns',
      'boards:menu.mySchedules',
    ])
  })

  it('ADMIN on a host with the notification center off ⇒ every leaf but Send broadcast (an extra, not a grant)', () => {
    const off = permissionsOf({ screens: [...SCREEN_KEYS], extras: { ...HOST_ON, notificationCenterOn: false } })
    const shown = labels(resolveMenu(MENU, off, offered).items)
    expect(labels(MENU).filter((l) => !shown.includes(l))).toEqual(['broadcast:menu.sendBroadcast'])
  })

  it('every key a leaf reads is one ADMIN holds — no leaf hangs on a three-field Attachments key', () => {
    for (const leaf of gatedLeaves(MENU)) {
      if (leaf.key) expect(SCREEN_KEYS).toContain(leaf.key)
    }
  })

  it('a single grant shows exactly its own leaves', () => {
    // The Reporting console (BackOffice 4830) is offered by the catalogue door, which checks each report's own run
    // grant server-side: for a call-centre-only session it lists no report, so its door says no — and so do My reports &
    // exports' (4831) capabilities doors, with no report to run and no screen to export.
    const catalogueSaysNo = (item: ShellMenuItem) => item.routerLink !== '/reporting/console' && item.routerLink !== '/reporting/runs'
    expect(labels(resolveMenu(MENU, permissionsOf({ screens: ['CallCenter:03'] }), catalogueSaysNo).items)).toEqual([
      'callcenter:menu.console',
    ])
  })
})
