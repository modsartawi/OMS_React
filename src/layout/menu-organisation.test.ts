/**
 * The Organisation nav group (BackOffice spec 4456; oms 1001-1005): the hierarchy board on `Organisation:03`, store duty
 * on `StoreDuty:03`, off the one permissions answer, failing closed. Read out of the real `MENU`, never re-declared.
 */
import { describe, expect, it } from 'vitest'
import { permissionsFromQuery, permissionsOf } from '@/core/permissions'
import { MENU, type ShellMenuItem } from './menu-model'
import { isGated, resolveMenu } from './useVisibleMenu'

const group = MENU.find((g) => g.labelKey === 'hierarchy-board:menu.organisation')
const labels = (items: ShellMenuItem[]): string[] => items.flatMap((i) => [i.labelKey, ...labels(i.items ?? [])])
const holding = (...screens: string[]) => permissionsOf({ screens })

describe('the Organisation nav group', () => {
  it('has the board and store duty under /organisation, each gated, just before Administration', () => {
    expect(group).toBeDefined()
    expect(group!.items!.map((i) => i.routerLink)).toEqual(['/organisation/hierarchy', '/organisation/store-duty', '/organisation/store-card'])
    for (const leaf of group!.items!) expect(isGated(leaf)).toBe(true)
    expect(MENU[MENU.indexOf(group!) + 1]?.labelKey).toBe('ua-admin:menu.admin')
  })

  it('shows each leaf for its own key, both for every org role', () => {
    expect(labels(resolveMenu([group!], holding('Organisation:03')).items)).toEqual([
      'hierarchy-board:menu.organisation',
      'hierarchy-board:menu.board',
    ])
    expect(labels(resolveMenu([group!], holding('StoreDuty:03')).items)).toEqual([
      'hierarchy-board:menu.organisation',
      'store-duty:menu.duty',
    ])
    expect(labels(resolveMenu([group!], holding('Organisation:03', 'StoreDuty:03')).items)).toHaveLength(3)
  })

  it('shows the store card for StoreCard:03 (BackOffice spec 4682)', () => {
    expect(labels(resolveMenu([group!], holding('StoreCard:03')).items)).toEqual([
      'hierarchy-board:menu.organisation',
      'store-card:menu.card',
    ])
  })

  it('disappears for the change keys alone, an error and pending', () => {
    const errored = permissionsFromQuery({ isPending: false, isError: true, data: undefined })
    const pending = permissionsFromQuery({ isPending: true, isError: false, data: undefined })
    for (const p of [holding(), holding('Organisation:02', 'StoreDuty:02', 'StoreCard:02'), errored, pending])
      expect(resolveMenu([group!], p).items).toEqual([])
  })
})
