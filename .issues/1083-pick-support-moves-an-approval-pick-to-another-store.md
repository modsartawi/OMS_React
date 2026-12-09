---
status: proving
spec: BackOffice 5019
blocked-by: BackOffice 5031, 1074
---

# 1083 — Pick support: a live approval pick is moved to another store

Spec: BackOffice 5019. Companion (UI half) of BackOffice ticket 5031. Wire contract: `built.md` "Built by 5031".

## What to build

**Move to another store**, a repair-menu entry, document-scoped: offered on a live (`OPEN` / `COMPLETE`) approval pick
(NPHS, WSFT, WP, WASL; `notApproval` / `notLive` otherwise). A **store picker** lists every open store
(`SdDocument/StoreDetails`, the app's one store lookup) but the pick's own, `code · city`; Confirm is off until one is
chosen. Body `{ toStore, reason, complaintRef }`. Done names the new store and its document (`newDocumentNo`).
The same store / unknown store / `PICK-00218` keep the dialog sendable (another store may pass).
`POST PickSupport/Document/{no}/Move`, behind `PickSupportRepair:06` (the menu is drawn only with `canRepairPickSupport`).

## Seams

`core/pick-support/repair.ts` (the entry, its `whyNot`, its stale codes) under vitest; the dialog by the drive.

## Proof (→ `tdd` red-green cycles)

- [x] `repairMenu` move: approval sources only, live only; `moveStoreOptions` drops the own store, dedupes, sorts;
  `PICK-00257`/`00258` Refresh, `00259`/`00260`/`00218`/`00003` resendable · vitest
- [x] Drive: picker lists the other stores only; Confirm off until chosen; body carries `toStore`; done names the new
  document (LTR + RTL)
- [x] `npm run lint`, `npm run typecheck`, `npm test` green
- [ ] Owner step: on test, move a live Wasfaty pick to another store; both stores see it as the store-change end and the new open.

## Done when

The proof is green; the on-test walk passes.

## Blocked by

- BackOffice 5031 (on BackOffice `spec5019`); 1074 (the menu and dialog contract).

## Comments

- 2026-12-10 (code review, branch `oms5019-review`): the new-store list says "Reading the stores…" / a failure line (`repair.storesLoading`/`storesFailed`, en+ar) like the dialog's other reads.
