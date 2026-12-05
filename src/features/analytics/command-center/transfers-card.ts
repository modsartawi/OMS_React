// oms 1040 (BackOffice spec 4717, ticket 4754): the command center's two transfer cards — the store profile's (what the
// pharmacy is proposed to give and to receive) and the Forecast & Supply room's (the day's proposals, in total and by
// region). Pure: the figures are the server's; the page only links them to the Proposals page (oms 1039).

import { transferProposalsHref } from '@/core/demand-planning-routes'
import type {
  CcStoreTransferSide,
  CcStoreTransferTrip,
  CcStoreTransfers,
  CcTransferRegion,
  CcTransferRoom,
  CcTransferTotals,
} from '@/core/models/command-center'

/** The answer's day as the Proposals page's `day=` (`yyyy-MM-dd`). */
const dayOf = (day: string): string => (day ?? '').slice(0, 10)

const isEmpty = (t: CcTransferTotals): boolean => t.trips === 0 && t.heldBack === 0

export interface StoreTransferSideView extends CcStoreTransferSide {
  /** Not `key`: a spread of the side would hand React its element key (review finding 16). */
  sideKey: 'gives' | 'receives'
  proposals: (CcStoreTransferTrip & { href: string })[]
}

export interface StoreTransferCardView {
  sides: StoreTransferSideView[]
  /** The pharmacy's trips of the day on the Proposals page. */
  allHref: string
  /** Nothing proposed either way, nothing held back. */
  empty: boolean
}

export function storeTransferCard(answer: CcStoreTransfers): StoreTransferCardView {
  const day = dayOf(answer.day)
  const side = (key: 'gives' | 'receives', s: CcStoreTransferSide): StoreTransferSideView => ({
    ...s,
    sideKey: key,
    proposals: (s.proposals ?? []).map((p) => ({
      ...p,
      href: transferProposalsHref({ day, trip: p.tripId }),
    })),
  })
  const sides = [side('gives', answer.gives), side('receives', answer.receives)]
  return {
    sides,
    allHref: transferProposalsHref({ day, store: answer.store }),
    empty: sides.every(isEmpty),
  }
}

export interface RoomCardView {
  /** `href` null for the trips with no region: the trips route cannot narrow to it (review finding 11). */
  regions: (CcTransferRegion & { href: string | null })[]
  allHref: string
  empty: boolean
}

export function roomCard(answer: CcTransferRoom): RoomCardView {
  const day = dayOf(answer.day)
  return {
    regions: (answer.regions ?? []).map((r) => ({
      ...r,
      href: (r.region ?? '').trim() ? transferProposalsHref({ day, region: r.region }) : null,
    })),
    allHref: transferProposalsHref({ day }),
    empty: isEmpty(answer),
  }
}
