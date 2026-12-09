---
status: proving
spec: BackOffice 5019
blocked-by: BackOffice 5025
---

# 1077 — Pick support: the case shows a serial's life, a document's till attempts and its hold ledger

Spec: BackOffice 5019, *Pick support becomes a repair console*. Companion (UI half) of BackOffice ticket 5025.
Wire contract: `E:\Projects\spec5019-notes\built.md` "Built by 5025".

## What to build

The Search tab of Pick support (`/oms/pick-support`) gets a case strip under the search box: **Diagnosis** (today's
answer), **Serial**, **Attempts**, **Holds**. All behind `PickSupport:03`; the doors stay the boundary.

- **Serial** — GTIN + serial → `GET PickSupport/Serial`: every picking document that held it (store, lot, state),
  every sale and return (HQ ledger and NewPos), the HQ net and the NewPos net side by side (never added), and a
  warning when two lots share the serial. Without the serial grant the server answers `serialWithheld: true` and
  the tab says the serial is restricted; nothing else is drawn.
- **Attempts** — a picking document → `GET PickSupport/Document/{no}/Attempts`: every till transaction that carried
  it, oldest first (source, receipt, store/till/operator, status, revision, opened/completed) and its units.
- **Holds** — a picking document → `GET PickSupport/Document/{no}/Holds`: HOLD / RELEASE / SOLD per unit, a unit
  still held but no longer on the document flagged, and each delivery's status times and steps.
- The document and serial are typed, or picked from the ones the current case names (the diagnosis's documents
  and units, the serial holds, the approval picks). Every unit's serial cell reads the server's `serialWithheld`.

## Spine reach

UI (Pick support Search tab) over BackOffice 5025

## Seams

Pure view modules under vitest (the repo has no RTL, spec 083): `case-view.ts` (URL state, the case's documents
and serials, the serial-life / attempts / hold-ledger readings).

## Proof (→ `tdd` red-green cycles)

- [x] `CaseTabs_UrlRoundTrips` · vitest (`case-view.test.ts`)
- [x] `CaseDocuments_And_Serials_FromTheCase_NeverAWithheldSerial` · vitest
- [x] `SerialLife_Withheld_DrawsNothing_LotConflictStandsOut` · vitest
- [x] `Attempts_RevisionNullReadsDash_HoldUnit_StaleHoldFlagged` · vitest (`holdUnitFlag`) + drive (`tools/pick-support-case-drive.mjs`: legacy revision reads "—")
- [x] `npm run lint`, `npm run typecheck`, `npm test` green
- [ ] Owner step: on test, the 1082 pair's serial shows both lots and both sales; a real document shows its attempts and holds.

## Boundaries

- Read-only. No new permission key: the serial grant is the server's `serialWithheld`, as ticket 540.
- English and Arabic (`pick-support` namespace).

## Done when

The proof is green; on test, the case's three tabs read a real serial and document.

## Blocked by

- BackOffice 5025 — the three read doors (merged on BackOffice `spec5019`).

## Comments

- 2026-12-09 (build, branch `oms5019-5025`): the case strip is Chips under the search box; its state is the URL
  (`?case=serial|attempts|holds&doc=&gtin=&serial=`, `case-view.ts`, merged into the page's one reading in
  `census-view.ts`). A new lookup returns the strip to Diagnosis. The three panels are `CaseHistory.tsx`; the subjects
  the case names (`caseDocuments` / `caseSerials`) come from the Resolve answer and the opened diagnosis (the same
  query `DeliveryDiagnosis` reads, one cache entry). A withheld serial is never offered.
- `DiagnosisPanel` is untouched (shared with Document Details and likely with the repair tickets' dialogs).
- Drive `tools/pick-support-case-drive.mjs` (stubbed doors, LTR + RTL, `DRIVE_CHANNEL=chrome` on this box since the
  bundled Chromium is not installed): 40/40. The existing `pick-support-drive.mjs` console half: 223/223.
- 2026-12-10 (code review, branch `oms5019-review`): a NEW key (typed, a Stuck now row, a list's document) drops the old case's `doc`/`gtin`/`serial` and lands on Diagnosis; tab switches still keep them (`askKey`/`openDelivery`/`openDocument` in `census-view.ts`, tested).
