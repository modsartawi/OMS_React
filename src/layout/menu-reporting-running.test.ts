/**
 * The Reporting group's Running reports leaf (BackOffice spec 4822, ticket 4834), read out of the REAL `MENU`: shown on
 * ReportJobAdmin:03 alone — even to an admin whose catalogue lists no report — and to nobody else.
 */
import { describe, expect, it } from 'vitest'
import { permissionsFromQuery, permissionsOf } from '@/core/permissions'
import { MENU, type ShellMenuItem } from './menu-model'
import { resolveMenu } from './useVisibleMenu'

const reporting = MENU.find((g) => g.labelKey === 'reporting-console:menu.reporting')!
const labels = (items: ShellMenuItem[]): string[] => items.flatMap((i) => [i.labelKey, ...labels(i.items ?? [])])
const visible = (screens: string[], offered: boolean) =>
  labels(resolveMenu([reporting], permissionsOf({ screens }), () => offered).items)

describe('the Running reports leaf', () => {
  it('ReportJobAdmin:03 shows it at /reporting/running, even with no report to run', () => {
    const leaf = reporting.items!.find((i) => i.labelKey === 'running-reports:menu.running')
    expect(leaf?.routerLink).toBe('/reporting/running')
    expect(visible(['ReportJobAdmin:03'], false)).toContain('running-reports:menu.running')
    expect(visible(['ReportJobAdmin:03'], true)).toContain('running-reports:menu.running')
  })

  it('🚩 a report runner, an auditor, a failed or a pending answer → no leaf', () => {
    expect(visible(['AuditCashAndBank:03', 'ReportJobAudit:03'], true)).not.toContain('running-reports:menu.running')
    for (const p of [
      permissionsFromQuery({ isPending: false, isError: true, data: undefined }),
      permissionsFromQuery({ isPending: true, isError: false, data: undefined }),
    ])
      expect(labels(resolveMenu([reporting], p, () => true).items)).not.toContain('running-reports:menu.running')
  })
})
