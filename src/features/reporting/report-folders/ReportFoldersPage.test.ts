import { createElement } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { api } from '@/core/api'
import { permissionsOf } from '@/core/permissions'
import { REPORT_FOLDERS_KEY, reportFoldersApi } from './api'
import { canAdministerReportFolders } from './access'
import { VIEW } from './folders-fixtures'
import { FoldersBody } from './ReportFoldersPage'
import { drawFolders, seeded } from './test-render'

// Ticket 4835: Folders & permissions — every folder (empty ones too) with its reports, each report's run grant read-only,
// the doors it calls, and the page hidden until ReportJobAdmin:03 is held.

const draw = (lng: 'en' | 'ar' = 'en', url = '/') =>
  drawFolders(createElement(FoldersBody), lng, seeded([[REPORT_FOLDERS_KEY, VIEW]]), url)

describe('the Folders & permissions page', () => {
  it('lists every folder, the emptied one too, with its report count', () => {
    const html = draw()
    expect(html).toContain('data-report-folders')
    expect([...html.matchAll(/data-admin-folder="([^"]+)"/g)].map((m) => m[1])).toEqual(['F-AUDIT', 'F-CASH', 'F-OLD', 'F-FIN'])
    expect(html).toMatch(/data-admin-folder="F-OLD"[^>]*data-report-count="0"/)
  })

  it('names each report’s run grant, read-only, so the admin knows what to grant in BackOffice', () => {
    const html = draw()
    expect(html).toMatch(/data-admin-report="AuditCashAndBank"/)
    expect(html).toMatch(/data-run-grant[^>]*><[^>]*>AuditCashAndBank:03</)
    expect(html).toContain('Audit cash and bank')
  })

  it('a selected folder offers rename and the moves the two-level rule allows', () => {
    const html = draw('en', '/?folder=F-FIN')
    expect(html).toMatch(/data-folder-editor="F-FIN"/)
    expect([...html.matchAll(/data-move-target="([^"]*)"/g)].map((m) => m[1])).toEqual(['', 'F-AUDIT', 'F-OLD'])
  })

  it('speaks Arabic', () => {
    expect(draw('ar')).toContain('المجلدات والصلاحيات')
  })

  it('🚩 hidden until ReportJobAdmin:03 is held', () => {
    expect(canAdministerReportFolders(permissionsOf({ screens: ['ReportJobAdmin:03'] }))).toBe(true)
    expect(canAdministerReportFolders(permissionsOf({ screens: ['AuditCashAndBank:03', 'ReportJobAudit:03'] }))).toBe(false)
  })

  it('calls the admin doors', async () => {
    const post = vi.spyOn(api, 'post').mockResolvedValue({})
    const put = vi.spyOn(api, 'put').mockResolvedValue({})
    await reportFoldersApi.create(null, 'Finance')
    await reportFoldersApi.rename('F/1', 'Money')
    await reportFoldersApi.move('F/1', 'F-AUDIT')
    await reportFoldersApi.refile('Audit/Key', 'F-FIN')
    expect(post).toHaveBeenCalledWith('Reports/Admin/Folders', { parentFolderId: null, name: 'Finance' })
    expect(put).toHaveBeenCalledWith('Reports/Admin/Folders/F%2F1', { name: 'Money' })
    expect(post).toHaveBeenCalledWith('Reports/Admin/Folders/F%2F1/Move', { parentFolderId: 'F-AUDIT' })
    expect(put).toHaveBeenCalledWith('Reports/Admin/Placements/Audit%2FKey', { folderId: 'F-FIN' })
    post.mockRestore()
    put.mockRestore()
  })
})
