/**
 * The board's own doors (`OrganisationWeb/*` beyond `Board`), through `@/core/api`. Oms 1001 adds the reads; oms 1002
 * adds the commands and their `…/Preview` twins. The `Board` read itself is `@/core/organisation/board`. DTOs in
 * `./wire`. Every read is gated `Organisation:03` on the server (a bare 403 otherwise).
 */
import { api } from '@/core/api'
import type { LocalDate } from '@/core/util/date-window'
import type {
  OrgBoardPerson,
  OrgChangeLogLine,
  OrgChangeResult,
  OrgEmployeeMatch,
  OrgLineBoard,
  OrgPlannedChange,
  OrgPreview,
  OrgSearchResult,
  OrgSeatedPerson,
  OrgUnplaced,
} from './wire'

/** The change log's filters; all blank = everything the viewer may read. */
export interface ChangeLogFilter {
  storeCode?: string | null
  positionId?: string | null
  personId?: string | null
  take?: number | null
}

/**
 * The side sheet's "Duty: today's hours" line reads `StoreDutyWeb/Hours` (gate `StoreDuty:03`). Only the fields the
 * line draws are typed here: the duty page owns the full `DutyHours` shape, and features never import each other.
 */
export interface StoreHoursToday {
  storeCode: string
  kindCode: string
  weeklyOpenHours: number
  days: { dayNo: number; open24: boolean; stretches: { openMinute: number; closeMinute: number; closesNextDay: boolean }[] }[]
}

export const hierarchyBoardApi = {
  unplaced(day?: LocalDate | null): Promise<OrgUnplaced> {
    return api.get<OrgUnplaced>('OrganisationWeb/Unplaced', { day })
  },
  planned(): Promise<OrgPlannedChange[]> {
    return api.get<OrgPlannedChange[]>('OrganisationWeb/Planned')
  },
  people(day?: LocalDate | null): Promise<OrgBoardPerson[]> {
    return api.get<OrgBoardPerson[]>('OrganisationWeb/People', { day })
  },
  search(q: string, day?: LocalDate | null, take = 20): Promise<OrgSearchResult> {
    return api.get<OrgSearchResult>('OrganisationWeb/Search', { q, day, take })
  },
  changeLog(filter: ChangeLogFilter = {}): Promise<OrgChangeLogLine[]> {
    return api.get<OrgChangeLogLine[]>('OrganisationWeb/ChangeLog', { ...filter })
  },
  lines(day?: LocalDate | null): Promise<OrgLineBoard> {
    return api.get<OrgLineBoard>('OrganisationWeb/Lines', { day })
  },
  holderHasLeft(day?: LocalDate | null): Promise<OrgSeatedPerson[]> {
    return api.get<OrgSeatedPerson[]>('OrganisationWeb/HolderHasLeft', { day })
  },
  seatedWithoutLogin(day?: LocalDate | null): Promise<OrgSeatedPerson[]> {
    return api.get<OrgSeatedPerson[]>('OrganisationWeb/SeatedWithoutLogin', { day })
  },
  hoursToday(storeCode: string, day?: LocalDate | null): Promise<StoreHoursToday | null> {
    return api.get<StoreHoursToday | null>('StoreDutyWeb/Hours', { storeCode, day })
  },
  employees(search: string, take = 20): Promise<OrgEmployeeMatch[]> {
    return api.get<OrgEmployeeMatch[]>('OrganisationWeb/Employees', { search, take })
  },
  /** Run a command (oms 1002). */
  command(door: OrgDoor, body: unknown): Promise<OrgChangeResult> {
    return api.post<OrgChangeResult>(door, body)
  },
  /** The command's `…/Preview` twin: the same body, nothing written, the OMS before/after and the warnings. */
  preview(door: OrgDoor, body: unknown): Promise<OrgPreview> {
    return api.post<OrgPreview>(`${door}/Preview`, body)
  },
}

/**
 * The organisation command doors (wire-organisation §3-4). Head-office doors need `Organisation:02`; the manager's
 * `Covers/Mine*` doors need only `Organisation:03` (the model checks the reach at the moment of the act). 🚩 Reverse,
 * Cancel planned and Edit planned have NO door on the server yet (wire-organisation §5) — they are not listed.
 */
export const ORG_DOORS = {
  move: 'OrganisationWeb/Moves',
  seat: 'OrganisationWeb/Seats',
  vacate: 'OrganisationWeb/Seats/End',
  replace: 'OrganisationWeb/Seats/Replace',
  addPerson: 'OrganisationWeb/People',
  editPerson: 'OrganisationWeb/People/Edit',
  open: 'OrganisationWeb/Positions',
  close: 'OrganisationWeb/Positions/Close',
  rename: 'OrganisationWeb/Positions/Rename',
  merge: 'OrganisationWeb/Positions/Merge',
  reparent: 'OrganisationWeb/Positions/Reparent',
  attach: 'OrganisationWeb/Attachments',
  storeClass: 'OrganisationWeb/StoreClass',
  cover: 'OrganisationWeb/Covers',
  coverEnd: 'OrganisationWeb/Covers/End',
  coverCancel: 'OrganisationWeb/Covers/Cancel',
  myCover: 'OrganisationWeb/Covers/Mine',
  myCoverEnd: 'OrganisationWeb/Covers/Mine/End',
  myCoverCancel: 'OrganisationWeb/Covers/Mine/Cancel',
} as const
export type OrgDoor = (typeof ORG_DOORS)[keyof typeof ORG_DOORS]

/** The cover doors: the head office's, or a manager's (`board.readOnly`) `Mine` twins. */
export const coverDoors = (readOnly: boolean) =>
  readOnly
    ? { set: ORG_DOORS.myCover, end: ORG_DOORS.myCoverEnd, cancel: ORG_DOORS.myCoverCancel }
    : { set: ORG_DOORS.cover, end: ORG_DOORS.coverEnd, cancel: ORG_DOORS.coverCancel }
