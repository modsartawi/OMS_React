/**
 * The store card's map pin (BackOffice spec 4682, ticket 4687), pure: the pin on the map and the latitude / longitude
 * fields beside it are one point. A drop or a click writes the two fields ({@link typedOf}); two good numbers in the fields
 * are the pin ({@link pinOf}); the save carries that point ({@link locationSave}). The server keeps the same six decimals
 * and the same rule (`StoreGpsParser.IsValidCoordinate`: in range, never (0, 0), refused `STORECARD-030`).
 */
import type { MapPlace } from '@/core/map/map-panel'
import type { StoreCardLocationSave } from './api'

/** A pin is kept at six decimals (about 11 cm): `StoreCardService.LocationScale`. */
export const LOCATION_DECIMALS = 6

/** The two fields as typed. */
export interface TypedPoint {
  lat: string
  lng: string
}

const text = (n: number) => n.toFixed(LOCATION_DECIMALS)

const number = (s: string): number | null => {
  const v = s.trim()
  // Plain decimals only: "24,7" or "1e1" is not a coordinate.
  if (!/^-?\d+(\.\d+)?$/.test(v)) return null
  return Number(v)
}

/** The fields a dropped or clicked place fills. */
export const typedOf = (place: MapPlace): TypedPoint => ({ lat: text(place.lat), lng: text(place.lon) })

/** The fields the store's saved point opens with: empty while it has none. */
export const typedFrom = (saved: { latitude: number | null; longitude: number | null }): TypedPoint =>
  saved.latitude == null || saved.longitude == null ? { lat: '', lng: '' } : typedOf({ lat: saved.latitude, lon: saved.longitude })

/** The pin the fields stand for, at six decimals; null for half a point, out of range, not a number, or (0, 0). */
export function pinOf(typed: TypedPoint): MapPlace | null {
  const lat = number(typed.lat)
  const lon = number(typed.lng)
  if (lat == null || lon == null) return null
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null
  const point = { lat: Number(text(lat)), lon: Number(text(lon)) }
  if (point.lat === 0 && point.lon === 0) return null
  return point
}

/** The save's body for what the fields show, or null while they hold no point. */
export function locationSave(storeCode: string, typed: TypedPoint): StoreCardLocationSave | null {
  const pin = pinOf(typed)
  return pin ? { storeCode, latitude: pin.lat, longitude: pin.lon } : null
}

/** Whether the fields' point differs from the store's saved one. */
/**
 * Review R2: whether this viewer may move the pin - the card editor, and only once the server takes a pin
 * (`canSavePin`, the card switch On). Before that the location is shown read-only with a note.
 */
export const pinEditable = (canEdit: boolean, location: { canSavePin: boolean }): boolean => canEdit && location.canSavePin

export function pinMoved(saved: { latitude: number | null; longitude: number | null }, typed: TypedPoint): boolean {
  const pin = pinOf(typed)
  if (!pin) return false
  return pin.lat !== saved.latitude || pin.lon !== saved.longitude
}
