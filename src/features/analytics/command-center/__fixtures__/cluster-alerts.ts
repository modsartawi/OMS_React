/**
 * Test-only (oms 1042): the cluster-alert lists in the shape BackOffice spec 4756 sends them (spec4756 a1c044051,
 * `CommandCenterClusterAlertReads.Row`, `...Decisions.MineAsync` / `DismissedAsync`, `...AcceptedReads`, `...MeasureReads`).
 * Figures raw, words `{ en, ar }`. C0101 (baby diapers) has one open move up and a broken step 2 to 3; C0202 one move down.
 */
import type {
  CcClusterAlertAcceptedList,
  CcClusterAlertDismissedList,
  CcClusterAlertList,
  CcClusterAlertMeasure,
  CcClusterAlertMeasuredList,
  CcClusterAlertOwnedList,
  CcClusterAlertRow,
  CcClusterAlertStepRow,
} from '@/core/models/cluster-alert'

export const row = (over: Partial<CcClusterAlertRow> = {}): CcClusterAlertRow => ({
  alertId: '01JCA0000000000000000P166',
  status: 'open',
  store: 'P166',
  storeName: 'Olaya 3',
  region: 'Center',
  direction: 'up',
  mark: 'under',
  clusterFrom: 2,
  clusterTo: 3,
  nightsOff: 52,
  nightsCounted: 56,
  weeks: 7,
  worthSarPerYear: 48000,
  moveWorthSar: 12000,
  salesSar: 30500,
  ownMedianSar: 21000,
  proposedMedianSar: 33000,
  openedNight: '2026-11-20',
  lastNight: '2026-12-03',
  reason: {
    en: 'Sold above cluster 2 on 52 of the last 56 nights: move to cluster 3.',
    ar: 'باع فوق المجموعة 2 في 52 من آخر 56 ليلة: انقله إلى المجموعة 3.',
  },
  appliedNight: '',
  resolvedReason: '',
  clusterBecame: 0,
  outcome: null,
  effect: { night: '2026-12-03', direction: 'up', items: 37, firstOrderSar: 18420, storeStockSar: null },
  ...over,
})

const down = row({
  alertId: '01JCA0000000000000000P210',
  store: 'P210',
  storeName: 'Khobar 1',
  region: 'East',
  direction: 'down',
  mark: 'over',
  clusterFrom: 4,
  clusterTo: 3,
  worthSarPerYear: 9000,
  effect: { night: '2026-12-03', direction: 'down', items: 12, firstOrderSar: null, storeStockSar: 4300 },
  reason: {
    en: 'Sold below cluster 4 on 50 of the last 56 nights: move to cluster 3.',
    ar: 'باع دون المجموعة 4 في 50 من آخر 56 ليلة: انقله إلى المجموعة 3.',
  },
})

export const STEP_REASON = {
  en: 'The typical store of cluster 3 sells 20,000 SAR, not more than cluster 2\'s 21,000 SAR (4 stores in cluster 3): repair the step before moving stores across it.',
  ar: 'المتجر النموذجي في المجموعة 3 يبيع 20,000 ريال، ليس أكثر من 21,000 ريال في المجموعة 2 (4 متجر في المجموعة 3): أصلح الدرجة قبل نقل المتاجر عبرها.',
}

export const stepFixture = (over: Partial<CcClusterAlertStepRow> = {}): CcClusterAlertStepRow => ({
  alertId: '01JCA00000000000000STEP2',
  status: 'open',
  stepFrom: 2,
  stepTo: 3,
  lowerMedianSar: 21000,
  upperMedianSar: 20000,
  upperClusterStores: 4,
  nightsBroken: 51,
  nightsCounted: 56,
  openedNight: '2026-11-25',
  lastNight: '2026-12-03',
  reason: STEP_REASON,
  ...over,
})

export const mineFixture = (over: Partial<CcClusterAlertOwnedList> = {}): CcClusterAlertOwnedList => ({
  scope: 'mine',
  canDecideAll: false,
  categories: [
    { category: 'C0101', categoryName: 'Baby diapers', division: 'Baby', ownerUserId: 'cm1', canDecide: true, alerts: [row()], brokenSteps: [stepFixture()] },
    { category: 'C0202', categoryName: 'Medicated cosmetics', division: 'Beauty', ownerUserId: 'cm1', canDecide: true, alerts: [down], brokenSteps: [] },
  ],
  ...over,
})

export const unownedFixture = (): CcClusterAlertOwnedList => ({
  scope: 'unowned',
  canDecideAll: false,
  categories: [
    {
      category: 'C0303',
      categoryName: 'Baby milk',
      division: 'Baby',
      ownerUserId: '',
      canDecide: false,
      // The night computed no effect for this one: "not known", never 0.
      alerts: [row({ alertId: '01JCA0000000000000000P400', store: 'P400', storeName: 'Tabuk 2', worthSarPerYear: 7000, effect: null })],
      brokenSteps: [],
    },
  ],
})

export const listFixture = (): CcClusterAlertList => ({
  categories: [
    {
      category: 'C0101',
      categoryName: 'Baby diapers',
      division: 'Baby',
      alerts: [row()],
      brokenSteps: [stepFixture()],
    },
    { category: 'C0202', categoryName: 'Medicated cosmetics', division: 'Beauty', alerts: [down], brokenSteps: [] },
  ],
})

export const acceptedFixture = (): CcClusterAlertAcceptedList => ({
  asOf: '2026-12-05',
  overdueDays: 14,
  moves: [
    {
      alertId: '01JCA0000000000000000P120',
      store: 'P120',
      storeName: 'Malaz 2',
      region: 'Center',
      category: 'C0101',
      categoryName: 'Baby diapers',
      direction: 'up',
      clusterFrom: 1,
      clusterTo: 2,
      acceptedBy: 'cm1',
      acceptedAt: '2026-11-10 09:30',
      daysWaiting: 25,
      overdue: true,
    },
    {
      alertId: '01JCA0000000000000000P121',
      store: 'P121',
      storeName: 'Malaz 3',
      region: 'Center',
      category: 'C0101',
      categoryName: 'Baby diapers',
      direction: 'down',
      clusterFrom: 3,
      clusterTo: 2,
      acceptedBy: 'cm1',
      acceptedAt: '2026-12-01 11:00',
      daysWaiting: 4,
      overdue: false,
    },
  ],
})

const NOTE = {
  en: 'Walk-in sales of the category in the eight weeks after the move against the eight weeks before, beside the stores that stayed in the old cluster. It shows what happened beside them; it does not show that the move caused it.',
  ar: 'مبيعات الفئة المباشرة في الأسابيع الثمانية بعد النقل مقابل الأسابيع الثمانية قبله، بجانب الفروع التي بقيت في العنقود السابق. يبيّن ما حدث بجانبها، ولا يبيّن أن النقل هو السبب.',
}

export const NOT_MEASURABLE = {
  en: 'Not measurable: the store had no walk-in sales in the category in the eight weeks before.',
  ar: 'غير قابل للقياس: لم تكن للفرع مبيعات مباشرة في الفئة خلال الأسابيع الثمانية السابقة.',
}

const measure = (over: Partial<CcClusterAlertMeasure>): CcClusterAlertMeasure => ({
  alertId: '01JCA0000000000000000P150',
  store: 'P150',
  storeName: 'Nakheel 1',
  region: 'Center',
  category: 'C0101',
  categoryName: 'Baby diapers',
  direction: 'up',
  clusterFrom: 2,
  clusterTo: 3,
  appliedNight: '2026-09-20',
  dueNight: '2026-11-15',
  measuredNight: '2026-11-15',
  status: 'measured',
  notMeasurableReason: null,
  notMeasurable: null,
  beforeFrom: '2026-07-26',
  beforeTo: '2026-09-19',
  afterFrom: '2026-09-21',
  afterTo: '2026-11-15',
  salesBeforeSar: 80000,
  salesAfterSar: 92000,
  changePct: 15,
  peerMedianChangePct: 3.2,
  peersMeasured: 11,
  joiningItems: 40,
  joiningWithStock: 31,
  joiningSold: 22,
  leavingItems: null,
  leavingStockSar: null,
  stockBeforeSar: 40000,
  stockAfterSar: 46000,
  stockChangeSar: 6000,
  note: NOTE,
  ...over,
})

export const measuredFixture = (): CcClusterAlertMeasuredList => ({
  measures: [
    measure({}),
    measure({
      alertId: '01JCA0000000000000000P151',
      store: 'P151',
      storeName: 'Nakheel 2',
      status: 'not-measurable',
      notMeasurableReason: 'no-sales-before',
      notMeasurable: NOT_MEASURABLE,
      salesBeforeSar: null,
      salesAfterSar: null,
      changePct: null,
      peerMedianChangePct: null,
      peersMeasured: null,
    }),
  ],
})

/** `GET .../Dismissed`: a store alert dismissed by a named manager, and a broken step dismissed by a user with no name. */
export const dismissedFixture = (): CcClusterAlertDismissedList => ({
  alerts: [
    {
      alertId: '01JCA0000000000000000P177',
      kind: 'store',
      category: 'C0101',
      categoryName: 'Baby diapers',
      division: 'Baby',
      alert: row({ alertId: '01JCA0000000000000000P177', store: 'P177', storeName: 'Rawdah 1', status: 'dismissed' }),
      step: null,
      reason: 'no-shelf-space',
      reasonText: { en: 'No shelf space', ar: 'لا توجد مساحة على الرف' },
      note: 'Gondola full until the refit',
      quietMonths: 6,
      quietUntil: '2027-06-04',
      dismissedBy: 'cm1',
      dismissedByName: 'Huda Saleh',
      dismissedAt: '2026-12-04T10:15:00',
    },
    {
      alertId: '01JCA00000000000000STEP9',
      kind: 'step',
      category: 'C0202',
      categoryName: 'Medicated cosmetics',
      division: 'Beauty',
      alert: null,
      step: stepFixture({ alertId: '01JCA00000000000000STEP9', status: 'dismissed', stepFrom: 3, stepTo: 4 }),
      reason: 'figures-wrong',
      reasonText: { en: 'The figures are wrong', ar: 'الأرقام خاطئة' },
      note: '',
      quietMonths: 3,
      quietUntil: '2027-03-01',
      dismissedBy: 'u.9931',
      dismissedByName: null,
      dismissedAt: '2026-12-01T08:00:00',
    },
  ],
})
