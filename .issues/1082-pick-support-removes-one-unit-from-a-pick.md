---
status: proving
spec: BackOffice 5019
blocked-by: BackOffice 5030, 1074
---

# 1082 — Pick support: one unit is removed, leaving the line short

Spec: BackOffice 5019. Companion (UI half) of BackOffice ticket 5030. Wire contract: `built.md` "Built by 5030".

## What to build

**Remove a unit**, a repair-menu entry, unit-scoped: offered on an `OPEN` / `COMPLETE` document with a unit (`notLive` /
`noUnits` otherwise); the unit is chosen from every unit. Done shows the state change (COMPLETE → OPEN) and the store's words.
`POST PickSupport/Document/{no}/Line/{line}/Unit/{index}/Remove`, behind `PickSupportRepair:06` (the menu is drawn only with `canRepairPickSupport`).

## Seams

`core/pick-support/repair.ts` (the entry, its `whyNot`, its stale codes) under vitest; the dialog by the drive.

## Proof (→ `tdd` red-green cycles)

- [x] `repairMenu` remove: OPEN/COMPLETE with a unit; `PICK-00255`/`00256` offer Refresh · vitest
- [x] Drive: every unit offered; the chosen unit's door is posted (LTR + RTL)
- [x] `npm run lint`, `npm run typecheck`, `npm test` green
- [ ] Owner step: on test, remove one unit of a COMPLETE pick; its hold is released and the till shows the line short.

## Done when

The proof is green; the on-test walk passes.

## Blocked by

- BackOffice 5030 (on BackOffice `spec5019`); 1074 (the menu and dialog contract).
