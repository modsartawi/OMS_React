/**
 * Test-only: the supply room's answers in the shape the shipped server sends (BackOffice spec 4765, `GET
 * CommandCenter/Supply`, `/Supply/Series`, `/Supply/Stores`; `CommandCenterSupplyRoom`, `CommandCenterSupplyLevel`,
 * `CommandCenterSupplySeries`, `CommandCenterSupplyStores`): camelCase properties, the reasons keyed as written, every
 * one of the eight present, shares as fractions with six decimals, null when nothing was judged.
 */
import type { AnalyticsLabel } from '@/core/models/analytics'
import type { CcSupplyLevel, CcSupplyRoom, CcSupplySeries, CcSupplyStores } from '@/core/models/command-center'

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
