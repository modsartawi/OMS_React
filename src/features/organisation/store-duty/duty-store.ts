import { create } from 'zustand'
import type { DutyDayInput, DutyKind } from './wire'

/**
 * The duty page's cross-tab state (F for oms 1003-1005). The tabs talk through THIS store rather than through each
 * other's files: 1004's "Open the draft" fills `storeCode`, `draft`, `proposePreset` and `calendarFrom` and switches
 * the tab; 1004's preview toggle writes `previewWaiting`, which 1003's resulting hours read; 1003's week editor starts
 * from `draft` when one is set. The picked store also lives in the URL (`?store=`); `storeCode` here is the store the
 * draft belongs to.
 */

/** Staffing beside the week (the counts are integers; hours and the overlap are at most 24). */
export interface DutyStaffing {
  pharmacistsDay: number
  hoursPerPharmacistDay: number
  pharmacistsFriday: number
  hoursPerPharmacistFriday: number
  overlapHours: number
}

/** A week handed to the editor from elsewhere (a period draft, a waiting proposal, a roster). */
export interface DutyDraftWeek {
  days: DutyDayInput[]
  staffing: DutyStaffing
  /** The roster the draft was copied from; null = none. */
  basedOnRosterId: string | null
  /** A short machine hint of where the draft came from (for example `PERIOD_DRAFT`, `WAITING`); null = none. */
  hint: string | null
}

/** What the propose dialog opens with. */
export interface DutyProposePreset {
  kind: DutyKind
  periodId: string | null
  from: string | null
  to: string | null
}

export interface DutyPageState {
  storeCode: string | null
  draft: DutyDraftWeek | null
  proposePreset: DutyProposePreset | null
  /** The day the resulting-hours calendar starts from; null = today. */
  calendarFrom: string | null
  /** Draw the waiting proposals over the resulting hours (1004's toggle, read by 1003). */
  previewWaiting: boolean
  setStoreCode: (storeCode: string | null) => void
  setDraft: (draft: DutyDraftWeek | null) => void
  setProposePreset: (preset: DutyProposePreset | null) => void
  setCalendarFrom: (from: string | null) => void
  setPreviewWaiting: (on: boolean) => void
  /** One call for "Open the draft": the store, its week, the preset and the calendar's start together. */
  openDraft: (open: { storeCode: string; draft: DutyDraftWeek; proposePreset: DutyProposePreset | null; calendarFrom: string | null }) => void
  /** Forget the draft and the preset (after a propose, a write or a cancel). */
  clearDraft: () => void
}

export const useDutyStore = create<DutyPageState>((set) => ({
  storeCode: null,
  draft: null,
  proposePreset: null,
  calendarFrom: null,
  previewWaiting: false,
  setStoreCode: (storeCode) => set({ storeCode }),
  setDraft: (draft) => set({ draft }),
  setProposePreset: (proposePreset) => set({ proposePreset }),
  setCalendarFrom: (calendarFrom) => set({ calendarFrom }),
  setPreviewWaiting: (previewWaiting) => set({ previewWaiting }),
  openDraft: ({ storeCode, draft, proposePreset, calendarFrom }) => set({ storeCode, draft, proposePreset, calendarFrom }),
  clearDraft: () => set({ draft: null, proposePreset: null }),
}))
