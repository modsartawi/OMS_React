/**
 * Test-only: the supply room's answers in the shape the shipped server sends (BackOffice spec 4765, `GET
 * CommandCenter/Supply`, `/Supply/Series`, `/Supply/Stores`; `CommandCenterSupplyRoom`, `CommandCenterSupplyLevel`,
 * `CommandCenterSupplySeries`, `CommandCenterSupplyStores`): camelCase properties, the reasons keyed as written, every
 * one of the eight present, shares as fractions with six decimals, null when nothing was judged.
 */
import type { AnalyticsLabel } from '@/core/models/analytics'
import type {
  CcForecastFigures,
  CcSupplyCard,
  CcSupplyForecast,
  CcSupplyInbound,
  CcSupplyLevel,
  CcSupplyOwed,
  CcSupplyOwedFigure,
  CcSupplyRoom,
  CcSupplySeries,
  CcSupplyShortages,
  CcSupplyStores,
} from '@/core/models/command-center'

const REASONS = {
  Blocked: 0,
  CountLock: 0,
  NoStockAnywhere: 0,
  NoStockAtSupplyingWarehouse: 0,
  OnExcludedList: 0,
  SharedShortStock: 0,
  Unexplained: 0,
  ZeroedByPercentage: 0,
}

/** A level with its counts; the shares as the server rounds them. */
export function level(key: string, asked: number, pending: number, sentInFull: number, notSent: number, reasons: Partial<typeof REASONS> = {}): CcSupplyLevel {
  const judged = asked - pending
  const sentReduced = Math.max(0, judged - sentInFull - notSent)
  const unitsAsked = asked * 10
  const unitsPending = pending * 10
  const unitsJudged = unitsAsked - unitsPending
  const unitsSent = sentInFull * 10 + sentReduced * 5
  return {
    key,
    asked,
    pending,
    judged,
    sentInFull,
    sentReduced,
    sentDifferentQuantity: 0,
    notSent,
    unitsAsked,
    unitsPending,
    unitsJudged,
    unitsSent,
    linesShare: judged > 0 ? Math.round((sentInFull / judged) * 1e6) / 1e6 : null,
    unitsShare: unitsJudged > 0 ? Math.round((unitsSent / unitsJudged) * 1e6) / 1e6 : null,
    reasons: { ...REASONS, ...reasons },
    last28Days: null,
  }
}

const with28 = (l: CcSupplyLevel, d28: CcSupplyLevel): CcSupplyLevel => ({ ...l, last28Days: d28 })

/** Head office's room: the chain, three warehouses, regions (one with none held) and categories (one unclassified). */
export function roomFixture(): CcSupplyRoom {
  return {
    night: '2026-12-04',
    dataAsOf: '2026-12-02',
    available: true,
    band: null,
    chain: with28(level('all', 1200, 40, 1044, 80, { NoStockAnywhere: 50, SharedShortStock: 20, Unexplained: 10, Blocked: 4 }), level('all', 33000, 0, 29700, 2100)),
    warehouses: [
      with28(level('DR01', 600, 20, 551, 30, { NoStockAnywhere: 25 }), level('DR01', 16000, 0, 14560, 900)),
      with28(level('DR02', 400, 12, 340, 34, { NoStockAtSupplyingWarehouse: 20 }), level('DR02', 11000, 0, 9790, 800)),
      with28(level('DR03', 200, 8, 153, 16), level('DR03', 6000, 0, 5350, 400)),
    ],
    regions: [level('Center', 500, 10, 441, 30), level('East', 300, 10, 261, 20), level('(none)', 20, 0, 18, 2)],
    categories: [level('Skin care', 400, 10, 351, 25), level('(unclassified)', 30, 0, 27, 3)],
    cards: [],
    owed: null,
    shortages: null,
    inbound: null,
  }
}

/** The server's band for a restricted reader (`AnalyticsReaderScope.Band`). */
export const SUPPLY_BAND: AnalyticsLabel = { en: 'Showing your 2 stores (Patch 7)', ar: 'عرض فروعك (2) - المنطقة 7' }

/** A restricted reader's room: their band, the chain and regions over their stores, and no warehouse. */
export function restrictedRoomFixture(): CcSupplyRoom {
  const room = roomFixture()
  return {
    ...room,
    band: SUPPLY_BAND,
    chain: level('all', 60, 2, 52, 4, { NoStockAnywhere: 4 }),
    warehouses: [],
    regions: [level('Center', 60, 2, 52, 4)],
    categories: [level('Skin care', 20, 0, 18, 2)],
  }
}

/**
 * Seven nights of the chain: the 2nd did not run (no point), the 4th ran on a day with no outcome line (`available:
 * false`). Every other night has its level.
 */
export function seriesFixture(): CcSupplySeries {
  const point = (night: string, linesShareOf: [number, number]) => ({
    night,
    dataAsOf: night,
    available: true,
    level: level('all', linesShareOf[1], 0, linesShareOf[0], linesShareOf[1] - linesShareOf[0]),
  })
  return {
    by: 'chain',
    key: 'all',
    from: '2026-11-28',
    to: '2026-12-04',
    band: null,
    points: [
      point('2026-11-28', [90, 100]),
      // 2026-11-29: the night did not run.
      point('2026-11-30', [85, 100]),
      { night: '2026-12-01', dataAsOf: '2026-11-29', available: false, level: null },
      point('2026-12-02', [88, 100]),
      point('2026-12-03', [91, 100]),
      point('2026-12-04', [87, 100]),
    ],
  }
}

/** The pharmacies behind the Center region. */
export function storesFixture(): CcSupplyStores {
  return {
    by: 'region',
    key: 'Center',
    night: '2026-12-04',
    dataAsOf: '2026-12-02',
    available: true,
    band: null,
    stores: [level('P166', 40, 2, 34, 3), level('P412', 25, 0, 25, 0)],
  }
}

// ── oms 1045: the sections below service level (BackOffice 4768, 4769, 4770) ──────────────────────────────────────

const owedFigure = (key: string, lines: number, units: number, value: number, expectedUnits: number): CcSupplyOwedFigure => ({
  key,
  lines,
  units,
  value,
  expectedLines: Math.round(lines / 2),
  expectedUnits,
  expectedShare: units > 0 ? Math.round((expectedUnits / units) * 1e6) / 1e6 : null,
})

/** What is owed over 14 days (`CommandCenterSupplyOwed`), valued at retail; head office sees warehouses too. */
export function owedFixture(): CcSupplyOwed {
  return {
    available: true,
    needsSwitch: '',
    from: '2026-11-21',
    to: '2026-12-04',
    days: 14,
    valueBasis: 'retail',
    expectedAvailable: true,
    expectedNeedsSwitch: '',
    total: owedFigure('all', 320, 4200, 186500.5, 1680),
    warehouses: [owedFigure('DR01', 200, 2600, 120000, 1300), owedFigure('DR02', 120, 1600, 66500.5, 380)],
    regions: [owedFigure('Center', 180, 2400, 101000, 1000), owedFigure('(none)', 4, 40, 900, 0)],
    categories: [owedFigure('Skin care', 90, 1100, 52000, 500)],
    items: [
      { item: '100234', description: 'Panadol Extra 24 tabs', lines: 40, stores: 31, units: 520, value: 9100, expectedOn: '2026-12-09', expectedLines: 20 },
      { item: '100877', description: 'Bepanthen cream 30g', lines: 22, stores: 18, units: 300, value: 7350, expectedOn: '', expectedLines: 0 },
    ],
  }
}

/** Shortages coming in 14 days (`CommandCenterSupplyShortages`). */
export function shortagesFixture(): CcSupplyShortages {
  return {
    available: true,
    needsSwitch: '',
    days: 14,
    warehouses: [
      {
        warehouse: 'DR01',
        day: '2026-12-04',
        status: 'Done',
        count: 2,
        items: [
          {
            storageLocation: '0001',
            item: '100234',
            itemName: 'Panadol Extra 24 tabs',
            runsOutOn: '2026-12-08',
            daysAway: 4,
            noDeliveryExpected: true,
            nextDeliveryOn: '',
            daysWithoutStock: 10,
            unitsAffected: 640,
            stores: [{ store: 'P166', qty: 40, firstDay: '2026-12-08' }],
          },
          {
            storageLocation: '0002',
            item: '100877',
            itemName: 'Bepanthen cream 30g',
            runsOutOn: '2026-12-12',
            daysAway: 8,
            noDeliveryExpected: false,
            nextDeliveryOn: '2026-12-15',
            daysWithoutStock: 3,
            unitsAffected: 90,
            stores: [],
          },
        ],
      },
    ],
  }
}

/** Inbound (`CommandCenterSupplyInbound`): two warehouses, one late line, one supplier slipped. */
export function inboundFixture(): CcSupplyInbound {
  return {
    available: true,
    needsSwitch: '',
    valueBasis: 'retail',
    night: '2026-12-04',
    today: '2026-12-05',
    warehouses: [
      { warehouse: 'DR01', dueLines: 42, dueUnits: 8800, dueValue: 310000, lateLines: 3, lateValue: 12500 },
      { warehouse: 'DR02', dueLines: 18, dueUnits: 2400, dueValue: 95000, lateLines: 0, lateValue: 0 },
    ],
    late: [
      {
        warehouse: 'DR01',
        document: '4500012345',
        line: '00010',
        supplier: 'S1001',
        supplierName: 'Gulf Pharma Supplies',
        item: '100234',
        itemName: 'Panadol Extra 24 tabs',
        openQty: 600,
        expected: '2026-11-28',
        daysLate: 7,
        value: 10500,
        overdue: true,
        storesOwed: 12,
      },
    ],
    slipped: {
      available: true,
      needsSwitch: '',
      enoughHistory: true,
      week: '2026-11-29',
      suppliers: [
        { supplier: 'S1001', supplierName: 'Gulf Pharma Supplies', warehouse: 'DR01', medianDays: 9, p80Days: 14, receipts: 22, earlierMedianDays: 6, earlierWeek: '2026-09-06', slipDays: 3 },
      ],
    },
  }
}

/** The three cards as 4770 sends them (`cards: [{key, figures}]`), in order. */
export function cardsFixture(): CcSupplyCard[] {
  return [
    { key: 'transfers', figures: { heldBack: 4, heldBackValue: 1200, lines: 85, qty: 940, trips: 6, value: 22500 } },
    { key: 'pushes', figures: { measuredShare: 0.62, waiting: 3 } },
    { key: 'urgent', figures: { waitingToday: 5 } },
  ]
}

/** Head office's room with every 1045 section and card. */
export function fullRoomFixture(): CcSupplyRoom {
  return { ...roomFixture(), owed: owedFixture(), shortages: shortagesFixture(), inbound: inboundFixture(), cards: cardsFixture() }
}

/**
 * oms 1050: the room's `forecast` (`DpForecastAccuracyView`, BackOffice 4799) in the shape the server ships — every warehouse
 * read, the latest stored night 2026-12-04, error and bias as shares of the units sold (four places), null when nothing sold.
 */
export function forecastFixture(over: Partial<CcSupplyForecast> = {}): CcSupplyForecast {
  const row = (warehouse: string, speedClass: string, category: string, error: number | null, bias: number | null, storeItems = 120): CcForecastFigures => ({
    warehouse,
    speedClass,
    category,
    storeItems,
    forecastUnits: 1000,
    soldUnits: error == null ? 0 : 950,
    absErrorUnits: 180,
    biasUnits: 50,
    error,
    bias,
  })
  return {
    warehouse: '',
    available: true,
    night: '2026-12-04T00:00:00',
    keptSince: '2026-08-01T00:00:00',
    daysKept: 126,
    daysNeeded: 28,
    classes: [row('', 'fast', '', 0.1834, 0.0526, 900), row('', 'medium', '', 0.4120, -0.0815, 600), row('', 'new', '', null, null, 4)],
    categories: [row('', 'fast', 'Skin care', 0.15, 0.04), row('', 'fast', '', 0.2, 0.0003), row('', 'medium', 'Skin care', 0.38, -0.09)],
    warehouses: [row('DR01', 'fast', '', 0.17, 0.05), row('DR01', 'medium', '', 0.4, -0.08), row('DR02', 'fast', '', 0.2, 0.06)],
    history: [
      { night: '2026-11-27T00:00:00', speedClass: 'fast', error: 0.19, bias: 0.06 },
      { night: '2026-11-27T00:00:00', speedClass: 'medium', error: 0.42, bias: -0.07 },
      { night: '2026-12-04T00:00:00', speedClass: 'fast', error: 0.1834, bias: 0.0526 },
      { night: '2026-12-04T00:00:00', speedClass: 'medium', error: 0.412, bias: -0.0815 },
    ],
    ...over,
  }
}
