/**
 * oms 1043: one cluster alert as the server sends it (BackOffice spec4756 a1c044051, `CommandCenterClusterAlertDetail`,
 * `CommandCenterClusterAlertSummary`). Sample figures; the words the server writes are its own
 * (`CommandCenterClusterAlertEffectWords`).
 */
import type {
  CcClusterAlertDetail,
  CcClusterAlertEffect,
  CcClusterAlertMeasure,
  CcClusterAlertRow,
  CcClusterAlertStepRow,
  CcClusterAlertSummary,
} from '@/core/models/cluster-alert'

export const ALERT_ID = '01JDCLUSTERALERT000000P166'

export const rowFixture = (over: Partial<CcClusterAlertRow> = {}): CcClusterAlertRow => ({
  alertId: ALERT_ID,
  status: 'open',
  store: 'P166',
  storeName: 'Riyadh Olaya',
  region: 'CENTER',
  direction: 'up',
  mark: 'under',
  clusterFrom: 3,
  clusterTo: 4,
  nightsOff: 52,
  nightsCounted: 56,
  weeks: 7,
  worthSarPerYear: 96400,
  moveWorthSar: 24100,
  salesSar: 61250,
  ownMedianSar: 38900,
  proposedMedianSar: 58300,
  openedNight: '2026-11-28',
  lastNight: '2026-12-04',
  reason: {
    en: 'P166 sells C0712 Sun care like a cluster 4 store on 52 of the last 56 nights.',
    ar: 'تبيع P166 فئة C0712 العناية من الشمس كفرع في العنقود 4 في 52 من آخر 56 ليلة.',
  },
  appliedNight: '',
  resolvedReason: '',
  clusterBecame: 0,
  outcome: null,
  effect: { night: '2026-12-04', direction: 'up', items: 37, firstOrderSar: 18420, storeStockSar: null },
  ...over,
})

export const STEP_ID = '01JDCLUSTERALERT00STEP0712'

/** A broken step of C0712: cluster 4's typical store sells less than cluster 3's. */
export const stepRowFixture = (over: Partial<CcClusterAlertStepRow> = {}): CcClusterAlertStepRow => ({
  alertId: STEP_ID,
  status: 'open',
  stepFrom: 3,
  stepTo: 4,
  lowerMedianSar: 38900,
  upperMedianSar: 36100,
  upperClusterStores: 6,
  nightsBroken: 51,
  nightsCounted: 56,
  openedNight: '2026-11-25',
  lastNight: '2026-12-04',
  reason: {
    en: 'The typical store of cluster 4 sells SAR 36,100, not more than SAR 38,900 in cluster 3: repair the step first.',
    ar: 'المتجر النموذجي في العنقود 4 يبيع 36,100 ريال، ليس أكثر من 38,900 ريال في العنقود 3: أصلح الدرجة أولًا.',
  },
  ...over,
})

export const effectUp = (over: Partial<CcClusterAlertEffect> = {}): CcClusterAlertEffect => ({
  night: '2026-12-04',
  direction: 'up',
  grade: 4,
  items: 37,
  firstOrderSar: 18420,
  targetStores: 41,
  storeStockSar: null,
  warehouseInStock: 29,
  warehouse: 'W100',
  isEstimate: true,
  estimate: {
    en: 'An estimate from the nightly matrix copy and stock at cost. It is not an order.',
    ar: 'تقدير من نسخة المصفوفة الليلية والمخزون بالتكلفة، وليس طلب شراء.',
  },
  labels: {
    items: { en: 'Items joining the list (estimate)', ar: 'أصناف تنضم إلى القائمة (تقدير)' },
    firstOrderSar: { en: 'First order at cost (estimate)', ar: 'الطلبية الأولى بالتكلفة (تقدير)' },
    warehouseInStock: { en: 'Items in stock at the warehouse today (estimate)', ar: 'أصناف متوفرة في المستودع اليوم (تقدير)' },
  },
  topItems: [
    { rank: 1, item: '100234', itemName: 'Sunblock SPF 50 lotion 200 ml', grade: 4, valueSar: 1240.5, warehouseUnits: 380 },
    { rank: 2, item: '100871', itemName: 'After-sun gel 150 ml', grade: 4, valueSar: 910, warehouseUnits: null },
  ],
  ...over,
})

export const effectDown = (): CcClusterAlertEffect => ({
  ...effectUp(),
  direction: 'down',
  grade: 3,
  items: 12,
  firstOrderSar: null,
  storeStockSar: 4300,
  warehouseInStock: null,
  labels: {
    items: { en: 'Items leaving the list (estimate)', ar: 'أصناف تخرج من القائمة (تقدير)' },
    storeStockSar: { en: "The store's stock of them at cost (estimate)", ar: 'مخزون الفرع منها بالتكلفة (تقدير)' },
  },
  topItems: [{ rank: 1, item: '100500', itemName: 'Tinted sunscreen 50 ml', grade: 3, valueSar: 820, warehouseUnits: null }],
})

export const measureFixture = (over: Partial<CcClusterAlertMeasure> = {}): CcClusterAlertMeasure => ({
  alertId: ALERT_ID,
  store: 'P166',
  storeName: 'Riyadh Olaya',
  region: 'CENTER',
  category: 'C0712',
  categoryName: 'Sun care',
  direction: 'up',
  clusterFrom: 3,
  clusterTo: 4,
  notMeasurableReason: null,
  status: 'measured',
  appliedNight: '2026-09-01',
  dueNight: '2026-10-27',
  measuredNight: '2026-10-27',
  notMeasurable: null,
  beforeFrom: '2026-07-07',
  beforeTo: '2026-08-31',
  afterFrom: '2026-09-02',
  afterTo: '2026-10-27',
  salesBeforeSar: 40000,
  salesAfterSar: 46000,
  changePct: 15,
  peerMedianChangePct: 2.5,
  peersMeasured: 18,
  joiningItems: 37,
  joiningWithStock: 31,
  joiningSold: 22,
  leavingItems: null,
  leavingStockSar: null,
  stockBeforeSar: 21000,
  stockAfterSar: 25500,
  stockChangeSar: 4500,
  note: { en: 'Beside the stores that stayed, not caused by the move.', ar: 'بجانب الفروع التي بقيت، وليس بسبب النقل.' },
  ...over,
})

export const detailFixture = (over: Partial<CcClusterAlertDetail> = {}): CcClusterAlertDetail => ({
  kind: 'store',
  category: 'C0712',
  categoryName: 'Sun care',
  canDecide: true,
  alert: rowFixture(),
  step: null,
  effect: effectUp(),
  events: [{ eventType: 'opened', eventAt: '2026-11-28T03:12:00', eventBy: 'CMDCENTER_AGENT', eventByName: null, night: '2026-11-27', reason: '', note: '' }],
  measure: null,
  ...over,
})

/** A broken step's page: no store, no effect. */
export const stepDetailFixture = (over: Partial<CcClusterAlertDetail> = {}): CcClusterAlertDetail =>
  detailFixture({ kind: 'step', alert: null, step: stepRowFixture(), effect: null, ...over })

export const summaryFixture = (over: Partial<CcClusterAlertSummary> = {}): CcClusterAlertSummary => ({
  asOf: '2026-12-05',
  canView: true,
  open: 1,
  accepted: 1,
  overdue: 1,
  brokenSteps: 0,
  counts: { en: 'Cluster alerts: 1 open, 1 accepted (1 overdue).', ar: 'تنبيهات العناقيد: 1 مفتوح، 1 مقبول (1 متأخر).' },
  categories: [{ category: 'C0712', categoryName: 'Sun care', division: 'C07' }],
  alerts: [
    { alertId: ALERT_ID, category: 'C0712', categoryName: 'Sun care', division: 'C07', acceptedAt: '', overdue: false, alert: rowFixture() },
    {
      alertId: '01JDCLUSTERALERT000000P402',
      category: 'C0712',
      categoryName: 'Sun care',
      division: 'C07',
      acceptedAt: '2026-11-10 09:30',
      overdue: true,
      alert: rowFixture({ alertId: '01JDCLUSTERALERT000000P402', store: 'P402', storeName: 'Dammam Corniche', status: 'accepted', direction: 'down', clusterFrom: 4, clusterTo: 3 }),
    },
  ],
  steps: [],
  ...over,
})
