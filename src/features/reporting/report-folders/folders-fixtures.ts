/** Test-only fixtures for the Folders & permissions tests (ticket 4835). Not imported by app code. */
import type { ReportFolderAdminView } from './api'

const t = (en: string) => ({ en, ar: en + ' (ar)' })
export const VIEW: ReportFolderAdminView = {
  folders: [
    { folderId: 'F-AUDIT', parentFolderId: null, name: 'Audit', path: 'Audit', reportCount: 0 },
    { folderId: 'F-CASH', parentFolderId: 'F-AUDIT', name: 'Cash & payments', path: 'Audit/Cash & payments', reportCount: 1 },
    { folderId: 'F-FIN', parentFolderId: null, name: 'Finance', path: 'Finance', reportCount: 0 },
    { folderId: 'F-OLD', parentFolderId: null, name: 'Emptied', path: 'Emptied', reportCount: 0 },
  ],
  reports: [
    {
      key: 'AuditCashAndBank',
      title: t('Audit cash and bank'),
      mode: 'Heavy',
      defaultFolder: 'Audit/Cash & payments',
      folderId: 'F-CASH',
      runController: 'AuditCashAndBank',
      runCommand: '03',
    },
  ],
}
