---
status: open
spec: BackOffice 4456
blocked-by: BackOffice 4476
---

# 1003 — The duty page shows a store's rosters, week and resulting hours, and a duty administrator writes directly

Spec: BackOffice `.issues/4456-the-store-hierarchy-and-the-duty-roster-are-kept-in-backoffice-and-fill-omss-storearea-and-storeduty-spec.md`.

## What to build

Organisation › Store duty, after `BackOffice/.issues/assets/4409-duty-screen-prototype.html`. EN/AR, RTL (the
timeline mirrors), dark mode. Screens say "opening stretch", never "shift".

- Store list grouped by patch ("yours", roster-today marks, waiting dot).
- Store page, one long scroll: Rosters table, Week (day picks with live counts, 30-hour timeline with a midnight
  line and quarter-hour dragging, "open 24 hours", "Custom…"), Resulting hours calendar coloured by roster with jumps
  to today and coming periods, a clicked day's rosters, Decision history.
- Staffing inputs with weekly open hours computed.
- Week editor live checks: overlap, close before open, fourth stretch, overnight past next opening.
- Duty administrator: direct write / end with a required note.

## Spine reach

UI (oms-react) → SIS.Api endpoints of the BackOffice tickets it is blocked by

## Proof (→ `tdd` red-green cycles)

- [x] `WeekEditor_LiveChecks` · vitest
- [x] `WeeklyHours_Computed` · vitest
- [x] `ResultingHours_ColouredByRoster` · vitest
- [x] `Rtl_TimelineMirrors` · vitest
- [ ] HITL: walked against a BackOffice host in English and Arabic, light and dark

## Boundaries

Reachable only through the `StoreDuty` view grant.

## Done when

Proof green.

## Blocked by

BackOffice 4476

## Comments

**2026-11-28 — built on stubs (branch `t1003`).** The four vitest Proofs are green: `week.test.ts`
(`WeekEditor_LiveChecks`, `WeeklyHours_Computed`), `resulting-hours.test.ts` (`ResultingHours_ColouredByRoster`),
`timeline.test.ts` (`Rtl_TimelineMirrors`, incl. a static-markup render of the timeline in EN and AR). Extra pure tests:
`store-list.test.ts`, `direct-write.test.ts`, `week-i18n.test.ts`. `checkWeek` mirrors the server's `DutyWeek.Check`
(codes, order, `closesNextDay` never inferred; an equal overnight close passes; Saturday wraps to Sunday), not the
4409 prototype. Weekly hours are exact (unrounded). The calendar is coloured **by roster**: the server's legend index
picks `--chart-1..5` (wrapping), `-1` = no colour; the kind shows as a T / P letter (owner may still prefer by-kind).

The stubbed drive `tools/organisation-1003-drive.mjs` passes 84/84 in EN/AR × light/dark (run with `DRIVE_PORT` and,
where Playwright's browser is not downloaded, `DRIVE_CHANNEL=chrome`). The HITL walk against a real BackOffice host
stays open.

Server gaps — degraded, no endpoint invented:

- **Store list marks.** No duty list door: the list is built from `OrganisationWeb/Board` (patch, holder / "vacant,
  acting", "yours"). The roster-today T / P marks and the waiting dot are left out, with a one-line note. Follow-up:
  `GET StoreDutyWeb/Stores?day=` → `{storeCode, kindToday, waiting}[]`.
- **Day-pick live counts.** No door: the "Common days" are this week's own shapes plus fixed seeds, with no count and
  a note. Follow-up: `GET StoreDutyWeb/CommonDays?dayNo=`.
- **Store class pill** in the header waits on `classCode` on `OrgBoardStore`.
- **"Start a change from this"** for a roster other than today's: `DutyRosterRow` carries no days, so the editor
  loads the roster through `StoreDutyWeb/Hours?day=<its fromDate>` and refuses (toast) when another roster wins that
  day. A `days` field on the row (or `Hours?rosterId=`) would make this exact.
- **Temporary reason** is free text (no catalogue yet; owner to confirm).
- Arabic does not render in this build (the app's i18n is en-only at runtime; the AR file is complete and the page
  mirrors under `dir=rtl`).

Wired to 1004 (after its merge): the preview passes `waitingQuery(storeCode)` from `./proposals-api` to
`previewOverlay`; a legend roster with `sourceCode` `WAITING_SOURCE` is drawn dashed and lettered W (tested in
`resulting-hours.test.ts`); `WaitingRows` mounts as a block above the rosters table; a `WAITING` draft with zero
staffing keeps the staffing the editor held (`keepHeldStaffing`, `week.test.ts`). The drive now passes 84/84.
`./api` and `./proposals-api` both export a `comingPeriodsQuery` (different keys, two cache entries for one door) —
worth folding into one in review.

- 2026-11-28 — Built on integration branch `spec/4456-hierarchy-duty` (b79e0155, with the code-review fixes). vitest Proof green; typecheck/test/lint green; stubbed Playwright drive green in EN/AR, light/dark. **Left open only for the HITL walk against a BackOffice host built from BackOffice `spec4456`** — set `status: done` once walked.
