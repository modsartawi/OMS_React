---
status: proving
spec: BackOffice 5019
blocked-by: BackOffice 5020
---

# 1074 — Pick support: a repair menu, and a delivered pick voided before invoicing is un-voided

Spec: BackOffice 5019, *Pick support becomes a repair console* (ADR 0159). Companion (UI half) of BackOffice ticket 5020.
Wire contract: `E:\Projects\spec5019-notes\built.md` "Built by 5020".

## What to build

- **The repair menu.** One **Repair** menu per picking document, drawn only with `canRepairPickSupport`
  (`PickSupportRepair:06` on the one `Auth/Permissions` answer, the way `PickSupport:06` gates Apply fix). It sits on the
  approval list's rows and on each document of the console's diagnosis. It is the home of every named repair: each
  repair is one entry of a registry (`core/pick-support/repair.ts`) saying its scope (document or unit), when it applies,
  and which refusals mean "the document moved on". An entry that does not apply to this document is listed disabled with
  why; the server still decides (it re-checks under the lock). Later repairs (5023 waive, 5029 reopen, 5030 remove unit,
  5031 move store) add an entry and a dialog body, nothing else.
- **The repair dialog contract.** Every repair dialog asks for a **reason** and a **complaint reference** (Confirm stays
  off until both carry text), sends once, and shows the answer: on success the state before → after, the revision, and
  what to tell the store (EN beside AR, each copyable); on refusal the server's `PICK-` code beside its sentence, input
  kept. A refusal that means the document moved on offers Refresh instead of a second press.
- **Unvoid for invoice.** `POST PickSupport/Document/{documentNo}/Unvoid { reason, complaintRef }`. Offered on a
  `VOIDED` / `PUTBACK` document of `OMS/NPHS/WSFT/WP/WASL` whose void reason is `EXPIRED`, `DELIVERED_UNSOLD` or
  `SUPPORT_RELEASED`. The answer shows whether the delivery read delivered (no hold taken) or how many holds were taken.

## Spine reach

UI (Pick support Search tab: approval list + diagnosis documents) over BackOffice 5020

## Seams

Pure modules under vitest (the repo has no RTL, spec 083): `core/pick-support/repair.ts` (the registry, the menu for a
document, the body, the outcome), `core/oms/access.ts` (`canRepairPickSupport`). The screen by the drive.

## Proof (→ `tdd` red-green cycles)

- [x] `canRepairPickSupport_ReadsPickSupportRepair06` · vitest (`access.test.ts`)
- [x] `RepairMenu_Unvoid_OnlyOnAnUnvoidableEnd_OfACoveredSource` · vitest (`repair.test.ts`)
- [x] `RepairBody_TrimmedReasonAndRef_NoActor` / `RepairOutcome_StaleRefusalOffersRefresh_InputRefusalResends_403Denied` · vitest
- [x] Drive (`tools/pick-support-repair-drive.mjs`, LTR + RTL): no menu without the grant; Unvoid sends the body once,
      shows the answer; a refusal shows its code and sentence
- [x] `npm run lint`, `npm run typecheck`, `npm test` green
- [ ] Owner step: on test (after `Seed-PickSupportRepair-Authorization.sql` and a role binding), un-void a delivered
      approval pick the sweep voided, and the store invoices it.

## Boundaries

- The grant is the switch; no flag. Show/hide only: the door checks `PickSupportRepair,06`.
- English and Arabic (`pick-support` namespace).

## Done when

The proof is green; on test, an un-voided delivered pick is consumed by an invoice.

## Blocked by

- BackOffice 5020 (merged on BackOffice `spec5019`).

## Comments

- 2026-12-10 (build, branch `oms5019-5020`): registry `core/pick-support/repair.ts`, menu `RepairMenu.tsx` (fixed-position
  popover, so the approval table's `overflow-x-auto` neither clips nor scrolls it), one dialog `RepairDialog.tsx` for every
  repair. Menu on the approval list rows and, in the console only (`DeliveryDiagnosis repairs`), inside each diagnosis
  document; Document Details is unchanged. Gate `canRepairPickSupport` = `PickSupportRepair:06` (R16). Stale codes (Refresh, no
  second press): PICK-00001/00238 for every repair, 00239-00242 for Unvoid; 00243 (take refused) and 00225 resend.
- Adding 5023/5029/5030/5031: one registry entry, one door in `api.ts`, `repair.<id>.{label,hint,title,what}` en+ar (the
  locale test demands them), its body in `RepairDialog`.
- Drive `tools/pick-support-repair-drive.mjs` 42/42 (LTR + RTL, `DRIVE_CHANNEL=chrome`, `DRIVE_PORT=5274`).
- 2026-12-10 (code review, branch `oms5019-review`): `RepairMenu` measures the end edge from `document.documentElement.clientWidth` (no scrollbar drift); the dialog's Source is `formatPair(sourceType, sourceKey)`, isolated once.
