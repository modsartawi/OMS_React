---
status: proving
spec: BackOffice 5019
blocked-by: BackOffice 5029, 1074
---

# 1081 — Pick support: a COMPLETE pick is reopened to OPEN

Spec: BackOffice 5019. Companion (UI half) of BackOffice ticket 5029. Wire contract: `built.md` "Built by 5029".

## What to build

**Reopen**, a repair-menu entry, document-scoped: offered only on a `COMPLETE` document (`notComplete` otherwise). No input
beyond the reason and complaint ref; done shows COMPLETE → OPEN, the revision and the store's words (holds kept).
`POST PickSupport/Document/{no}/Reopen`, behind `PickSupportRepair:06` (the menu is drawn only with `canRepairPickSupport`).

## Seams

`core/pick-support/repair.ts` (the entry, its `whyNot`, its stale codes) under vitest; the dialog by the drive.

## Proof (→ `tdd` red-green cycles)

- [x] `repairMenu` reopen: COMPLETE only; `PICK-00253` offers Refresh · vitest
- [x] Drive: offered on COMPLETE, disabled with why on OPEN; posts to its door; done COMPLETE → OPEN (LTR + RTL)
- [x] `npm run lint`, `npm run typecheck`, `npm test` green
- [ ] Owner step: on test, reopen a COMPLETE approval pick; the till sees it OPEN and confirms again.

## Done when

The proof is green; the on-test walk passes.

## Blocked by

- BackOffice 5029 (on BackOffice `spec5019`); 1074 (the menu and dialog contract).
