---
status: open
spec: BackOffice 4456
blocked-by: BackOffice 4479
---

# 1004 — A supervisor proposes hours and a senior decides from Awaiting me; the missing list confirms period hours

Spec: BackOffice `.issues/4456-the-store-hierarchy-and-the-duty-roster-are-kept-in-backoffice-and-fill-omss-storearea-and-storeduty-spec.md`.

## What to build

The chain on the duty page.

- Propose dialog: kind (normal from a date / temporary from–to with reason / period within a coming period), "Also
  for other stores" with whole-patch tick, who it will go to, the past-start warning, the overlap warning.
- Waiting proposal shown dashed beside what is in force: "waiting for <name>, <level> <position>"; withdraw; "start
  a change from this".
- Awaiting me tab with count: store, kind, dates, only changed days before → after, proposer and reason, step, the day
  it moves up; Approve; Reject with a required note.
- Missing period hours tab (supervisor and above): waiting vs nothing proposed, "Confirm last year's hours unchanged"
  for the ticked, "Open the draft".
- Preview toggle: waiting proposals drawn as if approved (screen-side only).

## Spine reach

UI (oms-react) → SIS.Api endpoints of the BackOffice tickets it is blocked by

## Proof (→ `tdd` red-green cycles)

- [x] `AwaitingMe_BeforeAfterDiff_OnlyChangedDays` · vitest (`awaiting.test.ts`)
- [x] `Reject_RequiresANote` · vitest (`reject.test.ts`)
- [x] `PreviewToggle_OverlaysWaiting` · vitest (`preview-overlay.test.ts`)
- [x] `AlsoForOtherStores_TicksAPatch` · vitest (`also-for-stores.test.ts`)
- [ ] HITL: walked against a BackOffice host in English and Arabic, light and dark

## Boundaries

—

## Done when

Proof green.

## Blocked by

BackOffice 4479

## Comments

**2026-11-28 — built on stubs (branch `t1004`, off `spec/4456-hierarchy-duty` with foundation F).** The four vitest
Proof cases are green, and so are `typecheck`, `npm test` and `lint`. HITL against a real BackOffice host is still open.
The stubbed drive `tools/organisation-1004-drive.mjs` passes 64/64 in en/ar × light/dark. It covers Awaiting me
(changed days only, Reject needs a note), Missing (order, tick eligibility, Open the draft → Store tab), and Store
(the waiting row, "waiting for" built from fields, the preview toggle, a PERIOD proposal ticking a whole patch). Run it
with `npx vite --port <p>`, then `DRIVE_PORT=<p> node tools/organisation-1004-drive.mjs`. `PW_CHANNEL=msedge` and
`PLAYWRIGHT_FROM` let it use an installed browser and this repo's Playwright.

What was built (`src/features/organisation/store-duty/`):

- Pure modules, each with a test:
  - `awaiting.ts`;
  - `reject.ts`;
  - `preview-overlay.ts` (latest start wins, then the shorter span, then the waiting proposal; a winning proposal
    joins the legend with `sourceCode: 'WAITING'`);
  - `also-for-stores.ts`;
  - `waiting-for.ts`;
  - `propose-form.ts`;
  - `draft-week.ts`;
  - `missing.ts`;
  - `proposal-refusals.ts` (`DUTY_PROPOSAL_CODES`, checked in `proposal-i18n.test.ts`).
- The doors in `proposals-api.ts`, plus the two badge hooks.
- The slot files: `WaitingRows`, `ProposeButton` (it opens `ProposeDialog`), `PreviewToggle`, `AwaitingMeTab`
  (with `RejectDialog`) and `MissingTab` (with `ConfirmUnchangedDialog`).

Gaps and hand-offs:

- **For 1003:**
  - Pass `waitingQuery(storeCode)` (exported from `./proposals-api`) as `previewOverlay`'s second argument when
    `previewWaiting` is set.
  - `WaitingRows` renders a block (a `<ul>`), not `<tr>`s. Mount it beside or above the rosters `<table>`, never
    inside its `<tbody>`.
  - A week handed over with hint `WAITING` (from "Start a change from this") has zero staffing, because
    `DutyWaitingProposal` carries none on the wire. The editor should keep the staffing it already holds.
- **Not built:**
  - The "My proposals" panel: there is no cross-store door (wire-duty §4).
  - The confirm dialog's "Goes to" column: it would need one `Route` call per store.
  - Approve and Reject on the waiting rows themselves: they are on Awaiting me.
- **Arabic:**
  - The position name, the proposer's name (`proposerNameEn`) and the store names are English only on the wire.
  - The Arabic "waiting for" line takes the person's and the level's Arabic names from the step.
  - The level names on Awaiting me come from client keys (`awaiting.level.<code>`), because `DutyAwaitingLine`
    carries only `levelCode`.
- **App-wide, not this ticket:** `oms.locale = ar` sets the direction at boot, but i18next stays `en` until
  `changeLanguage('ar')`. The drive switches the language explicitly, as the other Arabic drives do.
- **Owner to confirm:**
  - the temporary-roster reason catalogue (`REASON_CODES`);
  - the Missing badge counts the nothing-proposed stores of the first open must-confirm period only.

- 2026-11-28 — Built on integration branch `spec/4456-hierarchy-duty` (b79e0155, with the code-review fixes). vitest Proof green; typecheck/test/lint green; stubbed Playwright drive green in EN/AR, light/dark. **Left open only for the HITL walk against a BackOffice host built from BackOffice `spec4456`** — set `status: done` once walked.
