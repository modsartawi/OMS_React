---
status: open
spec: BackOffice 4456
blocked-by: BackOffice 4477, 4480
---

# 1005 — The duty administrator keeps the calendar and the chain from the Calendar and Administration tabs

Spec: BackOffice `.issues/4456-the-store-hierarchy-and-the-duty-roster-are-kept-in-backoffice-and-fill-omss-storearea-and-storeduty-spec.md`.

## What to build

- Calendar tab: year strip of periods (dashed where only the computed date exists), a table per country approved /
  waiting / not yet; type period dates with the computed hint; "Set dates", "Move dates"; period kinds per country
  with "every store must confirm".
- Administration tab (duty administrator only): chain settings per roster kind as a list of levels; steps stuck at
  the top; normal proposals waiting a week or more.

## Spine reach

UI (oms-react) → SIS.Api endpoints of the BackOffice tickets it is blocked by

## Proof (→ `tdd` red-green cycles)

- [x] `YearStrip_DashedWhenOnlyComputed` · vitest
- [x] `AdministrationTab_DutyAdminOnly` · vitest
- [x] `ChainSettings_EditLevelsPerKind` · vitest
- [ ] HITL: walked against a BackOffice host in English and Arabic, light and dark

## Boundaries

—

## Done when

Proof green.

## Blocked by

BackOffice 4477, 4480

## Comments

**2026-11-28 — built on branch `t1005` (oms-react), on top of foundation F (`9b5ed051`).**

Proof:

- `YearStrip_DashedWhenOnlyComputed` → `year-strip.test.ts` (dashed from the server flag, else no `fromDate`;
  `0001-01-01` = unset; positions by day of year as inline-start percentages; clipped to the year; leap year).
- `AdministrationTab_DutyAdminOnly` → `tabs.test.ts` (F's tab rule) extended: the badge's `StoreDuty:02` door is
  disabled for a non-administrator (`stuckCountQuery(false)`), and the badge counts `stuckAtTop`.
- `ChainSettings_EditLevelsPerKind` → `chain.test.ts` (toggle a level, nearest first by LevelRank like
  `DutyChainSettings.SetAsync`, empty = applies at once, kinds independent, only changed kinds posted).
- Also: `calendar.test.ts` (countries/kinds derived, Set vs Move, prefill, dates check), `period-i18n.test.ts`
  (`DUTY_PERIOD_CODES` and every built key in EN + AR).
- HITL stays open: a stubbed drive `tools/organisation-1005-drive.mjs` passes 59/59 in EN/AR x light/dark plus a
  viewer run (run with `DRIVE_PORT=<port> DRIVE_CHANNEL=chrome` here, as Playwright's own Chromium is not downloaded
  on this host). Not yet walked against a real BackOffice host. Note: the app's main entry keeps `lng: 'en'`, so the
  AR walk checks RTL layout and bidi; the Arabic strings are covered by the parity tests.

Gaps / follow-ups:

- **No period-kinds-per-country door** (`GET StoreDutyWeb/Periods/Kinds?country=`). Kinds are derived from
  `Periods/Year` for the shown year and the next; a kind added in this visit is kept locally until a period of it
  appears. A kind with no period in either year cannot be offered after a reload. Countries are derived the same way.
- Stuck-at-the-top rows link **"Open store"** (switches to the Store tab with `?store=`) instead of reusing 1004's
  Approve / Reject dialogs; wiring those in is a follow-up after 1004 merges.
- The Set dialog's effect note cannot say "to N stores" before the call (no count door); the toast reports the
  server's `drafts` / `rostersMoved` afterwards.
- Chain editor offers all four Operations levels (Supervisor..Director); the prototype offered Senior/District/Director
  only. The server accepts any Operations level; owner may want Supervisor hidden.


- 2026-11-28 — Built on integration branch `spec/4456-hierarchy-duty` (b79e0155, with the code-review fixes). vitest Proof green; typecheck/test/lint green; stubbed Playwright drive green in EN/AR, light/dark. **Left open only for the HITL walk against a BackOffice host built from BackOffice `spec4456`** — set `status: done` once walked.
