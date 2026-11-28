/**
 * The board's own doors (`OrganisationWeb/*` beyond `Board`), through `@/core/api`. Oms 1001 adds the reads; oms 1002
 * adds the commands and their `…/Preview` twins. The `Board` read itself is `@/core/organisation/board`. DTOs in
 * `./wire`. Every read is gated `Organisation:03` on the server (a bare 403 otherwise).
 */
import { api } from '@/core/api'
import type { LocalDate } from '@/core/util/date-window'
import type { OrgBoardPerson, OrgChangeLogLine, OrgLineBoard, OrgPlannedChange, OrgSearchResult, OrgSeatedPerson, OrgUnplaced } from './wire'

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
}
