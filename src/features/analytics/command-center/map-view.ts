/**
 * The kingdom map's pure half (oms 947, BackOffice spec 4165 "The kingdom map"; 1014 reads the shipped `CommandCenterHome`):
 * what the map and the region table show under a filter. Each pharmacy is a point in its stored colour for the filter,
 * each region a shape shaded by its share of flagged pharmacies, each region a row with the server's counts.
 *
 * The server stores a pharmacy's map colour (all issues) and each measure's colour; under a measure filter the point takes
 * the WORST of that filter's stored colours (red, then amber, then green) — the same reading the server's region table
 * counts by (a region's flagged under a filter = its pharmacies red on one of the filter's measures). No measure colour
 * under the filter: not scored, drawn hollow. The server sends a region's share, not a shade: the page shades it in
 * 10-point steps (none flagged = the neutral; 40% and over = the darkest), a legend's scale over the server's figure.
 *
 * Only a pharmacy's code and coordinates reach Google (spec 4165, ADR 0139): the points carry nothing else.
 */
import type { MapPoint, MapPolygon, MapSelection, MapView } from '@/core/map/map-panel'
import type { CcColour, CcFilter, CcPharmacyPoint, CcRegionKey, CommandCenterHome } from '@/core/models/command-center'
import { percent } from './format'
import type { CcT } from './lang'
import boundaries from './regions/ksa-bh-regions.json'

/** A region's shape from the front end's boundary file (`tools/command-center-regions.py`; geoBoundaries, CC BY 4.0). */
export interface RegionShape {
  region: CcRegionKey
  rings: readonly (readonly (readonly [number, number])[])[]
}

export const REGION_SHAPES: readonly RegionShape[] = (boundaries.regions as unknown as { region: string; rings: [number, number][][] }[]).map((r) => ({
  region: r.region,
  rings: r.rings,
}))

/** A stored colour's point ink: the status tokens (the contrast gate holds each on the map's light ground). */
export const POINT_INK: Readonly<Record<CcColour, string>> = Object.freeze({ green: '--success', amber: '--attention', red: '--danger' })

/** A pharmacy not scored under the filter: hollow, in the map's neutral grey. */
export const NOT_SCORED_INK = '--map-same'

/** A region's fill for the server's step: none flagged reads as the neutral, then the five shades of the map scale. */
export const SHADE_FILL = ['--map-none', '--map-scale-1', '--map-scale-2', '--map-scale-3', '--map-scale-4', '--map-scale-5'] as const

/** The whole zoom from which the pharmacies are drawn as points; zoomed further out, only the regions show. */
export const POINTS_FROM_ZOOM = 6

/** A row of the region table under the filter; the page names the region in its own words. */
export interface RegionTableRow {
  region: CcRegionKey
  scored: number
  flagged: number
  share: string
}

export interface KingdomView {
  points: MapPoint[]
  polygons: MapPolygon[]
  rows: RegionTableRow[]
}

/** The boundary file's shape for a server region: the server spells Bahrain out, the file calls it `BH`. */
export const shapeOf = (region: CcRegionKey): CcRegionKey => (region === 'Bahrain' ? 'BH' : region)

/** A point Google can place: both coordinates are numbers. A pharmacy without them is counted under the map, never drawn. */
export const placed = (p: CcPharmacyPoint): p is CcPharmacyPoint & { latitude: number; longitude: number } =>
  typeof p.latitude === 'number' && Number.isFinite(p.latitude) && typeof p.longitude === 'number' && Number.isFinite(p.longitude)

const RANK: Record<string, number> = { green: 1, amber: 2, red: 3 }

/** A pharmacy's stored colour under `filter`: its map colour for all issues, else the worst of the filter's measures. */
export function pointColour(p: CcPharmacyPoint, filter: CcFilter): CcColour | null {
  const colours = filter === 'all' ? [p.colour] : Object.values(p.colours[filter] ?? {})
  const worst = colours.reduce<string>((w, c) => ((RANK[c] ?? 0) > (RANK[w] ?? 0) ? c : w), '')
  return RANK[worst] ? (worst as CcColour) : null
}

/** A region's shade step for its share: 0 when none is flagged, then one step per 10 points, the fifth from 40%. */
export const shadeOf = (share: number | undefined): number => (!share || share <= 0 ? 0 : Math.min(5, Math.ceil(share * 10)))

/** The map's points, shapes and the table's rows under `filter`, in the server's order. */
export function kingdomView(
  home: Pick<CommandCenterHome, 'pharmacies' | 'regions'>,
  filter: CcFilter,
  t: CcT,
  shapes: readonly RegionShape[] = REGION_SHAPES,
): KingdomView {
  const points = home.pharmacies.filter(placed).map((p): MapPoint => {
    const colour = pointColour(p, filter)
    return colour
      ? { id: p.store, lon: p.longitude, lat: p.latitude, ink: POINT_INK[colour] }
      : { id: p.store, lon: p.longitude, lat: p.latitude, ink: NOT_SCORED_INK, hollow: true }
  })
  const shade = new Map(home.regions.map((r) => [shapeOf(r.region), shadeOf(r.filters[filter]?.share)]))
  const polygons = shapes.map((s): MapPolygon => ({ id: s.region, rings: s.rings, fill: SHADE_FILL[shade.get(s.region) ?? 0] }))
  const rows = home.regions.map((r): RegionTableRow => {
    const counts = r.filters[filter] ?? { scored: 0, flagged: 0, share: 0 }
    return { region: r.region, scored: counts.scored, flagged: counts.flagged, share: percent(counts.share, t) }
  })
  return { points, polygons, rows }
}

/** Selecting a region zooms to it: the box that holds its shape. Null for a region the boundary file does not draw. */
export function regionView(region: CcRegionKey, shapes: readonly RegionShape[] = REGION_SHAPES): MapView | null {
  const at = shapes.find((s) => s.region === shapeOf(region))?.rings.flat() ?? []
  if (at.length === 0) return null
  const lons = at.map(([lon]) => lon)
  const lats = at.map(([, lat]) => lat)
  return { kind: 'bounds', west: Math.min(...lons), south: Math.min(...lats), east: Math.max(...lons), north: Math.max(...lats) }
}

/** What a tap on the map chooses: a point opens its pharmacy's scorecard (the page puts it in the URL), a shape its region. */
export const mapSelectionAction = (selection: MapSelection): { kind: 'store'; storeCode: string } | { kind: 'region'; region: CcRegionKey } =>
  selection.kind === 'point'
    ? { kind: 'store', storeCode: selection.id }
    : { kind: 'region', region: selection.id === 'BH' ? 'Bahrain' : selection.id }

/** The region chosen, and how many choices so far: the count goes into the map's view key, so choosing the same region again zooms back to it. */
export interface RegionChoice {
  region: CcRegionKey | null
  nonce: number
}

export const NO_REGION: RegionChoice = { region: null, nonce: 0 }

export const selectRegion = (prev: RegionChoice, region: CcRegionKey | null): RegionChoice => ({ region, nonce: prev.nonce + 1 })
