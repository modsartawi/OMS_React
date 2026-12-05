/**
 * The Reporting nav group (BackOffice spec 4822, ticket 4830), read out of the REAL `MENU`. Each report carries its own
 * run grant, so the console leaf is offered only when the catalogue door — which checks those grants server-side — lists
 * a report; before that, the permissions answer must be in and hold some grant.
 */
import { describe, expect, it } from 'vitest'
import { permissionsFromQuery, permissionsOf } from '@/core/permissions'
import { MENU, type ShellMenuItem } from './menu-model'
import { isGated, offerAsked, resolveMenu } from './useVisibleMenu'

const reporting = MENU.find((g) => g.labelKey === 'reporting-console:menu.reporting')
const labels = (items: ShellMenuItem[]): string[] => items.flatMap((i) => [i.labelKey, ...labels(i.items ?? [])])
const holding = (...screens: string[]) => permissionsOf({ screens })
const errored = permissionsFromQuery({ isPending: false, isError: true, data: undefined })
const pending = permissionsFromQuery({ isPending: true, isError: false, data: undefined })
const visible = (p = holding('POSSAPCompareReport:03'), offered = true) =>
  labels(resolveMenu([reporting!], p, () => offered).items)

describe('the Reporting nav group', () => {
  it('exists beside Reports, its console leaf gated and offered by the catalogue door', () => {
    expect(reporting).toBeDefined()
    const reports = MENU.findIndex((g) => g.labelKey === 'reports:menu.reports')
    expect(MENU.indexOf(reporting!)).toBe(reports + 1)
    const leaf = reporting!.items![0]
    expect(leaf.routerLink).toBe('/reporting/console')
    expect(isGated(leaf)).toBe(true)
    expect(leaf.offered).toBeDefined()
  })

  it('a grant held and the catalogue listing a report → the group with its console', () => {
    expect(visible()).toEqual(['reporting-console:menu.reporting', 'reporting-console:menu.console'])
  })

  it('🚩 the catalogue lists no report this session may run → NO group', () => {
    expect(visible(holding('POSSAPCompareReport:03'), false)).toEqual([])
  })

  it('🚩 no grant at all, a failed or a pending answer → no group, and the catalogue door is never asked', () => {
    const leaf = reporting!.items![0]
    for (const p of [holding(), errored, pending]) {
      expect(visible(p)).toEqual([])
      expect(offerAsked(leaf, p)).toBe(false)
    }
  })
})
