import type { DutyCalendar, DutyWaitingProposal } from './wire'

/**
 * STUB owned by oms 1004 — F's identity. 1004 draws the waiting proposals over the calendar's days by the latest-start
 * rule (proof `PreviewToggle_OverlaysWaiting`, `preview-overlay.test.ts`). 1003's `ResultingHours` calls it when
 * `duty-store.previewWaiting` is set; keep the signature. Pure.
 */
export function previewOverlay(calendar: DutyCalendar, _waiting: readonly DutyWaitingProposal[]): DutyCalendar {
  return calendar
}
