// oms 1040 (BackOffice spec 4717, routes 4747 / 4749): beside a line a store is owed, the nearest store that can give
// it. Pure: no React, no `t`. Read once for tonight from `GET DemandPlanning/Transfers?by=receiver`, beside the same night's
// trips (their state), matched to the owed lines by store, item and warehouse (the night pairs the newest owed line of each).

import { transferProposalsHref } from '@/core/demand-planning-routes'
import type { TransferDay, TransferLine, TransferTrip } from '@/core/models/demand-planning-transfers'

/** What the page says beside an owed line. */
export interface GivingStore {
  giver: string
  giverCity: string
  /** The giver is of the receiver's own city (else of its region). */
  sameCity: boolean
  /** The giver's stock of the item. */
  stock: number
  /** How long that stock lasts the giver at its own average sale; null when it sells none. */
  daysOfCover: number | null
  /** What the proposal moves. */
  qty: number
  /** The trip the Proposals page opens on. */
  tripId: string
  /** The proposals' day (`yyyy-MM-dd`), the night's. */
  day: string
  /** The Proposals page on that trip (oms 1039). */
  href: string
}

/** Whole days a stock lasts at an average sale a day; null with no average. */
export function daysOfCover(stock: number, average: number): number | null {
  return average > 0 ? Math.floor(stock / average) : null
}

const norm = (value: string | null | undefined): string => (value ?? '').trim().toUpperCase()
const key = (store: string, item: string): string => `${norm(store)}|${norm(item)}`
const sameCity = (l: TransferLine): boolean => norm(l.giverCity) !== '' && norm(l.giverCity) === norm(l.receiverCity)

/** Nearest first: the receiver's city before its region, then the most moved, then the lower store code. */
function nearer(a: TransferLine, b: TransferLine): number {
  return Number(sameCity(b)) - Number(sameCity(a)) || b.qty - a.qty || (a.giver < b.giver ? -1 : a.giver > b.giver ? 1 : 0)
}

/** A trip still to be decided: its giver can be offered. Refused, below the minimum, superseded or decided is not (finding 4). */
const toDecide = (trip: Pick<TransferTrip, 'state' | 'canApprove'>): boolean => trip.state === 'proposed' || trip.canApprove

/**
 * The day's shortage proposals by receiver, item and warehouse; `of` names the nearest giver, or null when none can give.
 * Only a proposal whose trip is still to be decided counts (`trips`: the same night's trips, `GET …/Trips?case=shortage`);
 * until they are read, none does. An owed line is matched in its own warehouse (finding 5); one that names none, by store
 * and item.
 */
export function givingStores(
  day: TransferDay | undefined,
  trips: readonly Pick<TransferTrip, 'tripId' | 'state' | 'canApprove'>[] | undefined,
): {
  of: (store: string, item: string, warehouse?: string) => GivingStore | null
} {
  const live = new Set((trips ?? []).filter(toDecide).map((t) => t.tripId))
  const best = new Map<string, TransferLine>()
  const keep = (k: string, l: TransferLine) => {
    const held = best.get(k)
    if (!held || nearer(l, held) < 0) best.set(k, l)
  }
  for (const store of day?.stores ?? [])
    for (const l of store.lines ?? []) {
      if (l.case !== 'shortage' || !live.has(l.tripId)) continue
      keep(key(l.receiver, l.item), l)
      keep(`${key(l.receiver, l.item)}|${norm(l.warehouse)}`, l)
    }
  const dayOf = (day?.day ?? '').slice(0, 10)
  return {
    of: (store, item, warehouse) => {
      const l = best.get(norm(warehouse) ? `${key(store, item)}|${norm(warehouse)}` : key(store, item))
      return l
        ? {
            giver: l.giver,
            giverCity: l.giverCity,
            sameCity: sameCity(l),
            stock: l.giverStock,
            daysOfCover: daysOfCover(l.giverStock, l.giverAverage),
            qty: l.qty,
            tripId: l.tripId,
            day: dayOf,
            href: transferProposalsHref({ day: dayOf, trip: l.tripId }),
          }
        : null
    },
  }
}

/** The giving store beside an owed line: only a line still owed a quantity (`expectedQty`) and not sent again since. */
export function givingStoreOfLine(
  giving: ReturnType<typeof givingStores>,
  line: {
    store: string
    item: string
    warehouse?: string
    expectedQty: number
    isExpectedClosed: boolean
  },
): GivingStore | null {
  if (!(line.expectedQty > 0) || line.isExpectedClosed) return null
  return giving.of(line.store, line.item, line.warehouse)
}
