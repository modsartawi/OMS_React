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

/**
 * The item compare exactly as BackOffice 4837 declares it (`PosSapItemCompareReport.Parameters`): no fraction-items
 * option and no source choice, the flag forced while BOTH lists are empty, the three constants. Keep in step with the C#.
 */
export const POS_SAP_ITEM_COMPARE: ReportDefinition = {
  ...ITEM_COMPARE,
  parameters: [
    param({ key: 'period', kind: 'dateRange', required: true, label: t('Period', 'الفترة') }),
    param({ key: 'stores', kind: 'codeList', label: t('Stores', 'الفروع') }),
    param({ key: 'items', kind: 'codeList', label: t('Items', 'الأصناف') }),
    param({ key: 'total', kind: 'flag', label: t('Total for the period (no day)', 'إجمالي الفترة (بدون يوم)') }),
    param({
      key: 'differentOnly',
      kind: 'flag',
      label: t('Different only', 'المختلف فقط'),
      forcedWhenEmpty: ['stores', 'items'],
      forcedReason: t(
        'No store or item list: every item by day would be millions of rows.',
        'بدون قائمة فروع أو أصناف يكون التقرير ملايين الصفوف لكل صنف ويوم.',
      ),
    }),
    param({
      key: 'movementTypes',
      kind: 'constant',
      value: '251, 252, YN1, YN2, ZN1, ZN2, YS1, YS2, YL1, YL2',
      label: t('SAP movement types', 'أنواع الحركة في ساب'),
    }),
    param({
      key: 'itemRule',
      kind: 'constant',
      value: 'Numbers starting with C, D or G, or not 6 characters long',
      label: t('Items left out', 'الأصناف المستبعدة'),
    }),
    param({
      key: 'cost',
      kind: 'constant',
      value: "MBEW.VERPR: SAP's moving average price at the time of the run, in the plant's currency",
      label: t('Cost', 'التكلفة'),
    }),
  ],
}

/**
 * Erx status (Wasfaty folder) as BackOffice 5010 declares it: ONE pasted-rows parameter, reference + patient id, at most
 * 2,000 rows (the catalogue JSON in `E:\Projects\spec5005-notes\built.md` "Built by 5010"). Keep in step with the C#.
 */
export const ERX_STATUS: ReportDefinition = {
  ...ITEM_COMPARE,
  key: 'WasfatyErxStatus',
  title: t('Erx status', 'حالة الوصفات'),
  folderId: 'F-WASFATY',
  folderPath: [{ folderId: 'F-WASFATY', name: 'Wasfaty' }],
  parameters: [
    param({
      key: 'pairs',
      kind: 'pastedRows',
      required: true,
      label: t('Reference and patient id (paste from Excel)', 'المرجع وهوية المريض (الصق من Excel)'),
      columns: [
        { key: 'reference', label: t('Reference', 'المرجع'), required: true, maxLength: 20 },
        { key: 'patientId', label: t('Patient id', 'هوية المريض'), required: true, maxLength: 20 },
      ],
      maxRows: 2000,
    }),
  ],
}
