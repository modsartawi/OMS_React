/**
 * Field visits' wire shapes (BackOffice spec 4966; SIS.Api `FieldVisits*`, tickets 4967-4971), camelCase as the API sends
 * them. A date is the server's local wall clock (`2026-12-08T00:00:00`), never UTC.
 */

/** `GET FieldVisits/Access`: the reader's grants, their visiting level and the stores they may visit today. */
export interface FvAccess {
  canVisit: boolean
  canView: boolean
  canMaintainChecklist: boolean
  canReadHr: boolean
  /** SUPERVISOR, SENIOR, AREA, DIRECTOR; '' when the reader is not seated at a visiting level. */
  level: string
  stores: string[]
}

/** `GET FieldVisits/Stores`: one store the visitor may start a visit at today, with their open visit there, if any. */
export interface FvStore {
  store: string
  areaId: string
  areaName: string
  /** '' when there is none. */
  openVisitId: string
}

/** `GET FieldVisits/Plan`: one planned store on one day. */
export interface FvPlanRow {
  planId: string
  visitor: string
  day: string
  store: string
}

export interface FvItem {
  itemKey: string
  sortOrder: number
  textEn: string
  textAr: string
  isCompulsory: boolean
  maxScore: number
  /** null = not answered. */
  score: number | null
  finding: string
  answeredBy: string
  answeredTime: string
}

export interface FvSection {
  sectionKey: string
  sortOrder: number
  nameEn: string
  nameAr: string
  items: FvItem[]
}

/** The jobs a visit counts on duty (BackOffice 4969 `FvStaffJobs`). */
export const FV_STAFF_JOBS = ['PHARMACIST', 'ORDER_TAKER', 'LABOUR', 'OTHER'] as const
export type FvStaffJob = (typeof FV_STAFF_JOBS)[number]
/** The most of one job a visit counts (`FvStaffJobs.MaxCount`). */
export const FV_STAFF_MAX = 99

export interface FvStaffLine {
  job: string
  count: number
}

export interface FvPhoto {
  attachmentId: string
  /** '' = a photo of the visit, not of one item. */
  itemKey: string
}

/** One open point of the store (BackOffice 4970), as a visit's read carries it. */
export interface FvOpenPoint {
  pointId: string
  itemKey: string
  store: string
  sectionKey: string
  textEn: string
  textAr: string
  /** Open | Closed. */
  state: string
  openedTime: string
  ageDays: number
  lastScore: number
  lastFinding: string
  visitsSeen: number
  visitsSurvived: number
  storeDone: boolean
  storeDoneNote: string
}

export const FV_VISIT_STATES = ['Open', 'Ended'] as const

/** `GET FieldVisits/{visitId}` (and every write's answer): the visit, its checklist by section and its answers. */
export interface FvVisit {
  visitId: string
  store: string
  visitor: string
  visitorLevel: string
  areaId: string
  areaName: string
  visitDay: string
  state: string
  objective: string
  startedTime: string
  endedTime: string
  closedBySystem: boolean
  points: number
  maxPoints: number
  scorePercent: number
  answeredCount: number
  findingCount: number
  photoCount: number
  versionId: string
  notes: string
  /** The caller is the visitor and the server still takes changes. */
  canChange: boolean
  scale: number[]
  sections: FvSection[]
  staff: FvStaffLine[] | null
  photos: FvPhoto[] | null
  openPoints: FvOpenPoint[] | null
}

/** `POST FieldVisits/{visitId}/Photos`: the photo filed. */
export interface FvPhotoFiled {
  attachmentId: string
  itemKey: string
}
