/** Test-only fixtures for the console's tests (ticket 4830). Not imported by app code. */
import type { ReportDefinition, ReportParameterSchema } from './api'

const t = (en: string, ar = en + ' (ar)') => ({ en, ar })

const param = (over: Partial<ReportParameterSchema> & Pick<ReportParameterSchema, 'key' | 'kind'>): ReportParameterSchema => ({
  label: t(over.key),
  required: false,
  maxDays: 0,
  options: [],
  value: '',
  forcedWhenEmpty: [],
  forcedReason: null,
  ...over,
})

/** The item compare's form as 4837 will declare it: a forced flag, two lists, a choice and a constant. */
export const ITEM_COMPARE: ReportDefinition = {
  key: 'PosSapItemCompareReport',
  title: t('POS-SAP item compare'),
  purpose: t('Item quantities by store and day'),
  mode: 'Heavy',
  sources: ['Replica', 'Hana'],
  revision: 1,
  folderId: 'F-CASH',
  folderPath: [
    { folderId: 'F-AUDIT', name: 'Audit' },
    { folderId: 'F-CASH', name: 'Cash & payments' },
  ],
  favourite: false,
  parameters: [
    param({ key: 'period', kind: 'dateRange', required: true, maxDays: 31, label: t('Period', 'الفترة') }),
    param({ key: 'stores', kind: 'codeList', label: t('Stores', 'الفروع') }),
    param({ key: 'items', kind: 'codeList', label: t('Items', 'الأصناف') }),
    param({
      key: 'differentOnly',
      kind: 'flag',
      label: t('Different only', 'المختلف فقط'),
      forcedWhenEmpty: ['stores', 'items'],
      forcedReason: t('No store or item list: every item by day is millions of rows.', 'بدون قائمة فروع أو أصناف يكون التقرير ملايين الصفوف.'),
    }),
    param({ key: 'source', kind: 'choice', options: ['POS', 'SAP'], label: t('Source', 'المصدر') }),
    param({ key: 'movements', kind: 'constant', value: '251, 252', label: t('Movement types', 'أنواع الحركة') }),
  ],
  tables: [],
  waitingCount: 1,
  maxWaiting: 3,
  displayWaitSeconds: 30,
  runs: [],
}
