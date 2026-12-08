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
  /** The desktop reads (oms 1062) carry these too (BackOffice 4970 `FvOpenPointView`). */
  areaId?: string
  areaName?: string
  openedVisitId?: string
  lastVisitId?: string
  lastVisitTime?: string
  storeDoneBy?: string
  storeDoneTime?: string
  /** The store's "done" photo, an attachment id; '' = none. */
  donePhotoId?: string
  closedVisitId?: string
  closedTime?: string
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

// ── oms 1062: the desktop reads (BackOffice 4968, 4970, 4971, 4972) ──────────────────────────────────────────────────

/** `GET FieldVisits/Plan/Done`: one (day, store); `planId` '' = visited without a plan, `visitId` '' = no visit. */
export interface FvPlanDoneRow {
  day: string
  store: string
  planId: string
  visitId: string
}

/** A visitor's month, planned against done (BackOffice 4971 `FvPlanDone`). */
export interface FvPlanDone {
  visitor: string
  month: string
  planned: number
  /** Planned and visited. */
  done: FvPlanDoneRow[]
  /** Planned on a day already past, not visited. */
  notVisited: FvPlanDoneRow[]
  /** Planned for today or later, not visited yet. */
  ahead: FvPlanDoneRow[]
  /** Visited, not planned. */
  unplanned: FvPlanDoneRow[]
}

/** `GET FieldVisits/Plan/Visitors`: one visitor's month in numbers. */
export interface FvPlanDoneCount {
  visitor: string
  planned: number
  done: number
  notVisited: number
  ahead: number
  unplanned: number
}

export interface FvPlanDropped {
  fromDay: string
  store: string
  /** null when the target month has no twin of that weekday. */
  toDay: string | null
  /** NO_TWIN, PAST, LEVEL, STORE, AREA. */
  reason: string
}

/** `POST FieldVisits/Plan/Copy`. */
export interface FvPlanCopyResult {
  added: number
  alreadyPlanned: number
  dropped: FvPlanDropped[]
}

export interface FvActivityType {
  typeCode: string
  nameEn: string
  nameAr: string
  sortOrder: number
}

export interface FvActivity {
  activityId: string
  visitor: string
  day: string
  typeCode: string
  hours: number
  note: string
}

export interface FvNotVisitedStore {
  store: string
  /** null = never visited. */
  lastVisitDay: string | null
  daysSince: number | null
}

export interface FvNotVisitedArea {
  areaId: string
  areaName: string
  stores: FvNotVisitedStore[]
}

/** What the scores are grouped by (`?by=`). */
export const FV_SCORE_BY = ['store', 'section', 'area', 'visitor', 'month'] as const
export type FvScoreBy = (typeof FV_SCORE_BY)[number]

/** One group of ended visits (BackOffice 4972 `FvScoreRow`). */
export interface FvScoreRow {
  key: string
  nameEn: string
  nameAr: string
  level: string
  visits: number
  scoredVisits: number
  /** Percent, two decimals; null = no scored visit. */
  averageScore: number | null
  closedBySystem: number
  findings: number
}

export interface FvScores {
  by: string
  from: string
  to: string
  area: string
  rows: FvScoreRow[]
}

export interface FvStoreCard {
  store: string
  lastVisitId: string
  lastVisitDay: string | null
  /** Percent; null = no visit or nothing answered. */
  lastScore: number | null
  lastClosedBySystem: boolean
  lastVisitorLevel: string
  openPoints: number
  oldestOpenPointDays: number | null
}

/** A visit in a list: never its photos or its findings' words. */
export interface FvVisitSummary {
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
}

/** `GET FieldVisits/Stores/{store}/History`. */
export interface FvStoreHistory {
  store: string
  from: string
  to: string
  card: FvStoreCard
  months: FvScoreRow[]
  visits: FvVisitSummary[]
}

/** The levels a checklist item names (BackOffice `FvLevels`); '' on an item = every level. */
export const FV_LEVELS = ['SUPERVISOR', 'SENIOR', 'AREA', 'DIRECTOR'] as const

export interface FvChecklistItem {
  itemKey: string
  sectionKey: string
  sortOrder: number
  textEn: string
  textAr: string
  isCompulsory: boolean
  /** `;`-separated levels; '' = every level. */
  levels: string
  maxScore: number
  isRetired: boolean
  oldId: string
}

export interface FvChecklistSection {
  sectionKey: string
  sortOrder: number
  nameEn: string
  nameAr: string
  isRetired: boolean
  oldId: string
  items: FvChecklistItem[]
}

/** One version of the checklist; `sections` empty in the versions list. */
export interface FvChecklistVersion {
  versionId: string
  checklistCode: string
  number: number
  isCurrent: boolean
  /** SEED, EDIT, IMPORT. */
  source: string
  note: string
  createdBy: string
  createdTime: string
  sections: FvChecklistSection[]
}

/** `GET FieldVisitsChecklist`: the current version whole (null before the first) and every version, newest first. */
export interface FvChecklistView {
  version: FvChecklistVersion | null
  versions: FvChecklistVersion[]
}

/** A section added (`sectionKey` '') or changed; a field left out is left as it is. */
export interface FvSectionChange {
  sectionKey: string
  sortOrder?: number
  nameEn?: string
  nameAr?: string
  isRetired?: boolean
}

/** An item added (`itemKey` '') or changed; a field left out is left as it is. */
export interface FvItemChange {
  itemKey: string
  sectionKey?: string
  sortOrder?: number
  textEn?: string
  textAr?: string
  isCompulsory?: boolean
  levels?: string
  isRetired?: boolean
}

/** `POST FieldVisitsChecklist/Changes`: one change, against the version read; answers the version it made. */
export interface FvChecklistChange {
  baseVersionId: string
  note: string
  section?: FvSectionChange
  item?: FvItemChange
}

/** `POST FieldVisitsChecklist/Import`. */
export interface FvChecklistImportResult {
  version: FvChecklistVersion | null
  /** false = the file is the checklist already: nothing was made. */
  created: boolean
  sections: number
  items: number
  retired: number
  carried: number
}
