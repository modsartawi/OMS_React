/**
 * The Operations board read (`GET OrganisationWeb/Board`, BackOffice spec 4456, gate `Organisation:03`) and its wire
 * types, camelCase as they arrive. In `@/core/` because two features read it: the hierarchy board (oms 1001) draws the
 * tree, and the duty page's store list (oms 1003) groups stores by patch from the same answer.
 *
 * Source: `S/OrganisationDay.cs`, `S/OrganisationDay.Covers.cs`, `S/OrganisationBoard.cs` (wire-organisation §1).
 */
import { api } from '@/core/api'
import type { LocalDate } from '@/core/util/date-window'

/** A person in the organisation record (`S/OrganisationDay.cs:22-29`). */
export interface OrgPersonView {
  personId: string
  employeeNumber: string
  nameEn: string
  nameAr: string
  email: string
}

/** A deputy's cover on a position (`S/OrganisationDay.Covers.cs:126-136`); both days included. */
export interface OrgDeputyCover {
  coverId: string
  deputy: OrgPersonView | null
  allStores: boolean
  storeCodes: string[]
  fromDate: string
  toDate: string
}

/** The board on one day. `readOnly` = the viewer lacks `Organisation:02` (manager mode). */
export interface OrgBoard {
  day: string
  positions: OrgBoardPosition[]
  readOnly: boolean
}

export interface OrgBoardPosition {
  positionId: string
  /** null = top of the line. */
  parentPositionId: string | null
  /** `OPS_DIRECTOR` | `OPS_DISTRICT` | `OPS_SENIOR` | `OPS_SUPERVISOR` (a patch). */
  levelCode: string
  /** 1 = top. */
  levelRank: number
  nameEn: string
  nameAr: string
  holder: OrgPersonView | null
  vacant: boolean
  /** Set only when vacant: the first holder up the chain. */
  acting: OrgPersonView | null
  /** Stores beneath (a patch: its own). */
  storeCount: number
  /** A patch's own cards; [] above patch level. */
  stores: OrgBoardStore[]
  deputies: OrgDeputyCover[]
  /** Beneath the viewer today (BackOffice 4474). */
  yours: boolean
}

export interface OrgBoardStore {
  storeCode: string
  /** The store master's description. There is NO Arabic store name: show it in a `<bdi>` in both languages. */
  nameEn: string
  closed: boolean
  /** The next planned move after the board's day ("move planned"). */
  plannedMove: OrgPlannedMove | null
  yours: boolean
}

export interface OrgPlannedMove {
  effectiveDate: string
  toPatchPositionId: string
  changeSetId: string
}

/** The level code of a patch: the position that holds store cards. */
export const PATCH_LEVEL = 'OPS_SUPERVISOR'

export const organisationBoardApi = {
  /** The board on `day` (yyyy-MM-dd; absent = today). A future day shows the planned changes up to it as in force. */
  board(day?: LocalDate | null): Promise<OrgBoard> {
    return api.get<OrgBoard>('OrganisationWeb/Board', { day })
  },
}
