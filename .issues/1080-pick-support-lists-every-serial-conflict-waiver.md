---
status: proving
spec: BackOffice 5019
blocked-by: BackOffice 5027, 1079
---

# 1080 — Pick support: every serial-conflict waiver is listed

Spec: BackOffice 5019. Companion (UI half) of BackOffice ticket 5027. Wire contract: `built.md` "Built by 5027".

## What to build

A **Serial conflicts** tab on the Pick support page (`?tab=conflicts&from=&to=`), behind the page's `PickSupport:03`
(the door's own grant). `GET PickSupport/SerialConflicts?from=&to=`, newest first, the server's `total`.

- Each row: waived at, document + source, unit, GTIN, serial, this box's lot, document store / state / sale, the earlier
  sale (store, till, transaction) and its lot, reason, complaint ref, who. A row opens its document on Search.
- Serials drawn by the server's per-row `serialWithheld` (Restricted + the one-line note), never by a client flag.
- Window: local days, inclusive, blank = every waiver; a window ending before it starts is not asked (the tab says so).
- The weekly mail (`PickSerialWaiver:WeeklyMail`) is ops config, not a UI setting.

## Seams

`features/oms/pick-support/conflicts-view.ts` (URL state, door params) under vitest; the tab by the drive.

## Proof (→ `tdd` red-green cycles)

- [x] `conflictsQuery`: blank asks all, malformed day dropped, reversed window not asked; URL round trip inside the page
  reading · vitest
- [x] Drive: both rows and total; withheld serial Restricted with the note; both lots and both sales on the row; reversed
  window not sent; `from`/`to` sent; a row opens its document (LTR + RTL)
- [x] `npm run lint`, `npm run typecheck`, `npm test` green
- [ ] Owner step: on test, the waiver granted in 1079's walk is listed, with and without `PickSupportSerial,03`.

## Done when

The proof is green; on test, real waivers are listed.

## Blocked by

- BackOffice 5027 (on BackOffice `spec5019`); 1079.
