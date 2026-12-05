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

  it('a grant held and the doors offering → the group with its console and My reports & exports', () => {
    expect(visible()).toEqual(['reporting-console:menu.reporting', 'reporting-console:menu.console', 'my-reports:menu.myRuns'])
  })

  it('🚩 the catalogue lists no report this session may run → NO group', () => {
    expect(visible(holding('POSSAPCompareReport:03'), false)).toEqual([])
  })

  it('🚩 no grant at all, a failed or a pending answer → no group, and no door is ever asked', () => {
    for (const p of [holding(), errored, pending]) {
      expect(visible(p)).toEqual([])
      for (const leaf of reporting!.items!) expect(offerAsked(leaf, p)).toBe(false)
    }
  })
})

// Ticket 4831: My reports & exports — the caller's runs and exports on one page, in this group; the old My exports
// leaves of OMS, Collections and Insurance are gone, and the leaf carries the unopened count.
describe('My reports & exports', () => {
  const leaf = () => reporting!.items!.find((i) => i.routerLink === '/reporting/runs')
  const everywhere = (items: ShellMenuItem[]): ShellMenuItem[] => items.flatMap((i) => [i, ...everywhere(i.items ?? [])])

  it('sits in the Reporting group after the console, gated, offered by the capabilities doors, with the unopened count', () => {
    expect(reporting!.items!.map((i) => i.routerLink)).toEqual([
      '/reporting/console',
      '/reporting/runs',
      '/reporting/audit',
      '/reporting/running',
      '/reporting/folders',
    ])
    expect(leaf()).toMatchObject({ labelKey: 'my-reports:menu.myRuns', countKey: 'reporting.unopened' })
    expect(isGated(leaf()!)).toBe(true)
    expect(leaf()!.offered).toBeDefined()
  })

  it('is the only exports page in the menu: My exports left OMS, Collections and Insurance', () => {
    const links = everywhere(MENU).map((i) => i.routerLink)
    for (const old of ['/oms/exports', '/collection/exports', '/insurance/exports']) expect(links).not.toContain(old)
    expect(everywhere(MENU).map((i) => i.labelKey)).not.toContain('inquiry-export:menu.myExports')
  })

  it('an export-only user (no report to run) still sees it when the exports door offers', () => {
    expect(visible(holding('DocumentList:03'), true)).toContain('my-reports:menu.myRuns')
  })
})
