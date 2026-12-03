/**
 * The organisation DTOs beside the board (`OrganisationWeb/*`, BackOffice spec 4456): side lists, search, change log,
 * lines, employees, previews and command results, camelCase as they arrive. The board types themselves sit in
 * `@/core/organisation/board` because the duty page reads them too. Types only; a ticket that finds a field missing
 * adds one line.
 *
 * Path prefixes: `S/` = `Sartawi.Retail.Data/Modules/Organisation/Services/`, `D/` = `…/Organisation/Data/`.
 */
import type { OrgBoardPosition, OrgBoardStore, OrgPersonView } from '@/core/organisation/board'

// S/OrganisationBoard.cs — the side lists.
export interface OrgUnplaced {
  count: number
  stores: OrgBoardStore[]
}
export interface OrgPlannedChange {
  changeSetId: string
  author: string
  enteredAt: string
  effectiveDate: string
  /** OrgChangeKinds, e.g. MOVE_STORE. */
  kind: string
  subjects: string[]
  reasonCode: string
  note: string
}
export interface OrgBoardPerson {
  personId: string
  employeeNumber: string
  nameEn: string
  nameAr: string
  jobTitle: string
  seatPositionId: string | null
  seatPositionNameEn: string
}
export interface OrgSearchResult {
  stores: OrgBoardStore[]
  people: OrgBoardPerson[]
  positions: OrgBoardPosition[]
}

// D/OrgChangeLogLine.cs:9-26 — the change log.
export interface OrgChangeLogLine {
  changeLogLineId: string
  changeSetId: string
  author: string
  enteredAt: string
  effectiveDate: string
  kind: string
  subject: string
  fromValue: string
  toValue: string
  reasonCode: string
  note: string
  /** Set on cancel/edit/reverse lines: the change set they undo. */
  relatedChangeSetId: string
}

// S/OrganisationBoard.Lines.cs:10-60 — the OPX / Pro lines.
export interface OrgLineBoard {
  day: string
  lines: OrgLineView[]
  marks: OrgLineMark[]
}
export interface OrgLineView {
  lineCode: 'OPX' | 'PRO' | string
  positions: OrgLinePosition[]
}
export interface OrgLinePosition {
  positionId: string
  parentPositionId: string | null
  levelCode: string
  levelRank: number
  nameEn: string
  nameAr: string
  holder: OrgPersonView | null
  vacant: boolean
  acting: OrgPersonView | null
  attachments: OrgLineAttachmentView[]
  reachCount: number
}
export interface OrgLineAttachmentView {
  attachmentId: string
  /** '' when attached to a named store. */
  opsPositionId: string
  opsPositionNameEn: string
  /** '' when attached to an OPS position. */
  storeCode: string
  fromDate: string
  toDate: string
}
/** Drawn on the OPS tree. */
export interface OrgLineMark {
  opsPositionId: string
  lineCode: string
  positionId: string
  positionNameEn: string
}

// S/OrganisationEmployees.cs:13-24 — the add-person picker.
export interface OrgEmployeeMatch {
  employeeNumber: string
  displayName: string
  email: string
  phone: string
  isActive: boolean
  /** Already a person in the record. */
  inRecord: boolean
}

// SeatRole/OrganisationSeatRolePass.cs:184-201 — Holder has left / Seated without a login.
export interface OrgSeatedPerson {
  personId: string
  employeeNumber: string
  nameEn: string
  nameAr: string
  positionId: string
  positionNameEn: string
  holdsBy: 'SEAT' | 'COVER'
  disabledAt: string | null
}

// S/OrganisationCommands.cs, S/OrganisationPositionCommands.cs — previews and results.
export interface OrgPreview {
  effectiveDate: string
  planned: boolean
  /** Today for a change in force; the effective day for a planned one. */
  writtenOn: string
  stores: OrgPreviewStore[]
  warnings: OrgWarning[]
}
export interface OrgPreviewStore {
  storeCode: string
  shape: 'Placed' | 'Unplaced' | 'Closed' | 'None' | string
  /** Why the writer would leave the row as it is. */
  exception: string | null
  columns: OrgPreviewColumn[]
}
export interface OrgPreviewColumn {
  column: string
  before: string
  after: string
  changed: boolean
}
export interface OrgChangeResult {
  changeSetId: string
  /** Created person/position/seat/cover id; '' for a move. */
  subjectId: string
  effectiveDate: string
  planned: boolean
  touchedStores: string[]
  /** The change stands; OMS heals at the night run. A soft notice, never an error. */
  onSaveFailed: boolean
  warnings: OrgWarning[]
}
export interface OrgWarning {
  code: 'OrgOldSeatFallsVacant' | 'OrgActingPerson' | 'OrgHolderLeftWithoutSeat' | 'OrgEnglishNameShared' | string
  /** "EN / AR". */
  message: string
  positionId: string
  personId: string
}

// S/OrganisationCommands.cs:14-22 — every dated command carries these.
export interface OrgDated {
  /** null = today; a future day = planned; a past day needs a note. */
  effectiveDate?: string | null
  note?: string | null
  /** Free text, at most 30 characters. */
  reasonCode?: string | null
}

// Command bodies (oms 1002): S/OrganisationCommands.cs, S/OrganisationPositionCommands.cs, S/OrganisationCoverCommands.cs,
// S/OrganisationService.Lines.cs, S/OrganisationService.StoreClass.cs. Each door has a `…/Preview` twin taking the same body.
export interface OrgMoveStores extends OrgDated {
  storeCodes: string[]
  /** A patch (OPS_SUPERVISOR). */
  patchPositionId: string
}
export interface OrgSeatPerson extends OrgDated {
  personId: string
  positionId: string
}
export interface OrgEndSeat extends OrgDated {
  positionId: string
}
export interface OrgReplaceHolder extends OrgDated {
  positionId: string
  personId: string
}
/** Not dated. */
export interface OrgAddPerson {
  employeeNumber: string
  nameEn: string
  nameAr: string
  email: string
  mobile: string
  jobTitle: string
}
/** Not dated: in force at once. */
export interface OrgEditPerson {
  personId: string
  nameEn: string
  nameAr: string
  email: string
  mobile: string
  jobTitle: string
}
export interface OrgOpenPosition extends OrgDated {
  levelCode: string
  parentPositionId: string | null
  nameEn: string
  nameAr: string
  personId?: string | null
}
export interface OrgClosePosition extends OrgDated {
  positionId: string
}
/** Not dated (in force at once), but keeps a note and a reason. */
export interface OrgRenamePosition {
  positionId: string
  nameEn: string
  nameAr: string
  note?: string | null
  reasonCode?: string | null
}
export interface OrgMergePosition extends OrgDated {
  mergedPositionId: string
  survivorPositionId: string
}
export interface OrgReparentPosition extends OrgDated {
  positionId: string
  parentPositionId: string
}
export interface OrgAttachLine extends OrgDated {
  /** An OPX / PRO position. */
  positionId: string
  opsPositionIds?: string[]
  storeCodes?: string[]
}
export interface OrgSetStoreClass extends OrgDated {
  storeCode: string
  classCode: string
}
export interface OrgSetCover extends OrgDated {
  deputyPersonId: string
  positionId: string
  /** The cover's last day, both ends included. Required. */
  toDate: string | null
  allStores: boolean
  storeCodes?: string[]
}
export interface OrgEndCover extends OrgDated {
  coverId: string
}
export interface OrgCancelCover {
  coverId: string
  note?: string | null
}
