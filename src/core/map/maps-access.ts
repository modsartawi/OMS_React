/**
 * The analytics model's `maps` part (`GET Analytics/Model`, ADR 0139; BackOffice 3986): Google's browser key and the
 * optional map id the map panel draws with. ONE parser for every reader of the model (review of oms 1016/1017): the
 * analytics map chart (`features/analytics/boards/wire` `readModel`) and the command center's kingdom map
 * (`features/analytics/command-center/api` `mapsOf`) — two features, so the shared piece lives here.
 */
import type { MapsAccess } from './map-panel'

/** The `maps` part as sent, or null when it carries no key (a blank key is none); a blank or non-text map id is left out. */
export function readMapsAccess(raw: unknown): MapsAccess | null {
  if (!raw || typeof raw !== 'object') return null
  const { key, mapId } = raw as { key?: unknown; mapId?: unknown }
  if (typeof key !== 'string' || key.trim() === '') return null
  return { key, ...(typeof mapId === 'string' && mapId !== '' ? { mapId } : {}) }
}
