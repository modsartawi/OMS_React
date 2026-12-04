/**
 * Test-only (oms 947): the home answer with its map half filled, in the shape the shipped server sends
 * (`CommandCenterHome.pharmacies` / `.regions`, BackOffice `CommandCenterPharmacyPoint` / `CommandCenterRegionRow`):
 * each region's counts under each filter (share a fraction, four decimals), the pharmacies' stored colours (all issues,
 * and each filter's measures), and one pharmacy with no coordinates. Built on 946's `homeFixture`, so the brief is the
 * same. The map key is not on the home: it is the analytics model's (`mapsFixture`).
 */
import type { CcFilter, CcLang, CcMapsAccess, CcRegionCount, CommandCenterHome } from '@/core/models/command-center'
import { homeFixture } from './home'

const f = (scored: number, flagged: number): CcRegionCount => ({ scored, flagged, share: scored === 0 ? 0 : Math.round((flagged / scored) * 10000) / 10000 })

/** Each region's counts under each filter, as the server counted them, in its order (KSA regions, then Bahrain). */
const figures: [string, Record<CcFilter, CcRegionCount>][] = [
  ['Center', { all: f(260, 100), sales: f(260, 71), stock: f(258, 22), delivery: f(201, 14) }],
  ['East', { all: f(377, 148), sales: f(377, 96), stock: f(370, 61), delivery: f(300, 40) }],
  ['North', { all: f(120, 50), sales: f(120, 33), stock: f(119, 12), delivery: f(80, 30) }],
  ['South', { all: f(108, 44), sales: f(108, 20), stock: f(108, 41), delivery: f(70, 9) }],
  ['West', { all: f(103, 36), sales: f(103, 30), stock: f(101, 5), delivery: f(90, 11) }],
  ['Bahrain', { all: f(2, 0), sales: f(2, 0), stock: f(2, 0), delivery: f(0, 0) }],
]

export function mapHomeFixture(lang: CcLang = 'en'): CommandCenterHome {
  return {
    ...homeFixture(lang),
    regions: figures.map(([region, filters]) => ({ region, filters })),
    pharmacies: [
      {
        store: 'P166',
        region: 'Center',
        latitude: 24.71,
        longitude: 46.68,
        colour: 'red',
        colours: { sales: { 'sales-growth': 'red', 'receipts-growth': 'red', basket: 'amber' }, stock: { 'dead-stock-share': 'green' }, delivery: { delivery: 'amber' } },
      },
      {
        store: 'P031',
        region: 'East',
        latitude: 26.43,
        longitude: 50.1,
        colour: 'amber',
        colours: { sales: { 'sales-growth': 'green', 'receipts-growth': 'green', basket: 'green' }, stock: { 'dead-stock-share': 'red' }, delivery: { delivery: 'green' } },
      },
      // Not scored on delivery (under 20 orders): the measure is left out of its filter.
      {
        store: 'P402',
        region: 'West',
        latitude: 21.54,
        longitude: 39.17,
        colour: 'green',
        colours: { sales: { 'sales-growth': 'green', 'receipts-growth': 'green', basket: 'green' }, stock: { 'dead-stock-share': 'green' }, delivery: {} },
      },
      {
        store: 'B002',
        region: 'Bahrain',
        latitude: 26.22,
        longitude: 50.58,
        colour: 'green',
        colours: { sales: { 'sales-growth': 'green', 'receipts-growth': 'new', basket: 'green' }, stock: { 'dead-stock-share': 'amber' }, delivery: {} },
      },
      // No coordinates in the store dimension: counted under the map, never drawn.
      { store: 'P999', region: 'East', latitude: null, longitude: null, colour: 'red', colours: { sales: {}, stock: {}, delivery: {} } },
    ],
  }
}

/** The analytics model's `maps` part (`GET Analytics/Model`), the key the map draws with. */
export const mapsFixture = (): CcMapsAccess => ({ key: 'planted-test-key' })
