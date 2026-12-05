/**
 * The Reporting group's Folders & permissions leaf (BackOffice spec 4822, ticket 4835), read out of the REAL `MENU`: shown
 * on ReportJobAdmin:03 alone — even to an admin whose catalogue lists no report — and to nobody else.
 */
import { describe, expect, it } from 'vitest'
import { permissionsFromQuery, permissionsOf } from '@/core/permissions'
import { MENU, type ShellMenuItem } from './menu-model'
import { resolveMenu } from './useVisibleMenu'

const reporting = MENU.find((g) => g.labelKey === 'reporting-console:menu.reporting')!
const labels = (items: ShellMenuItem[]): string[] => items.flatMap((i) => [i.labelKey, ...labels(i.items ?? [])])
const visible = (screens: string[], offered: boolean) =>
  labels(resolveMenu([reporting], permissionsOf({ screens }), () => offered).items)

describe('the Folders & permissions leaf', () => {
  it('ReportJobAdmin:03 shows it at /reporting/folders, even with no report to run', () => {
    const leaf = reporting.items!.find((i) => i.labelKey === 'report-folders:menu.folders')
    expect(leaf?.routerLink).toBe('/reporting/folders')
    // 4834's Running reports rides the same grant and sits just above it.
    expect(visible(['ReportJobAdmin:03'], false)).toEqual([
      'reporting-console:menu.reporting',
      'running-reports:menu.running',
      'report-folders:menu.folders',
    ])
    expect(visible(['ReportJobAdmin:03'], true)).toContain('report-folders:menu.folders')
  })

  it('🚩 a report runner, an auditor, a failed or a pending answer → no leaf', () => {
    expect(visible(['AuditCashAndBank:03', 'ReportJobAudit:03'], true)).not.toContain('report-folders:menu.folders')
    for (const p of [
      permissionsFromQuery({ isPending: false, isError: true, data: undefined }),
      permissionsFromQuery({ isPending: true, isError: false, data: undefined }),
    ])
      expect(labels(resolveMenu([reporting], p, () => true).items)).toEqual([])
  })
})
