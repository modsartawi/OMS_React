---
status: proving
spec: BackOffice 5005
blocked-by: BackOffice 5011
---

# 1066 — The Wasfaty area opens, and an erx or an approval is looked up by reference

Spec: BackOffice 5005, *Wasfaty moves to the web*. Built from `E:\Projects\OMS_React` on this box.

## What to build

Creates the **Wasfaty area**: a top-level nav group "Wasfaty" / "وصفتي" with the `/wasfaty` URL prefix. Each
entry is gated by its BackOffice screen grant, and a user with none of the grants sees no group.

Two pages:
- **Erx look-up** (`WasfatyErxList` grant): type a reference and see its erxs. Open one to see the patient,
  encounter, diagnoses and prescribed drugs with their **trade alternatives**.
- **Approval look-up** (`WasfatyAprList` grant): type a reference and see its approval requests. Open one to see
  the authorization, activities, diagnoses and status. The drill-down is read-only; the WPF stubs are not copied.

Both pages:
- tell **"nothing found"** apart from **"the Wasfaty service did not answer"**;
- export the list to Excel.

## Spine reach

UI (new area, two pages) over BackOffice 5011

## Proof (→ `tdd` red-green cycles)

- [x] `WasfatyMenu_HiddenWithoutAnyWasfatyGrant` · vitest (`src/layout/menu-wasfaty.test.ts`)
- [x] `ErxLookup_NothingFound_DiffersFromServiceDown` · vitest (`src/features/wasfaty/erxs/ErxLookupPage.test.ts`; mutation-checked: dropping the `WSF-INQ-02` branch or `retryOnMount: false` turns it red)
- [x] `ErxLookup_OpensOneErx_ShowsDrugsAndTradeAlternatives` (fixtures) · vitest (`erx-fixtures.ts`)
- [x] `ApprovalLookup_OpensOneApproval_ReadOnly` · vitest (`src/features/wasfaty/approvals/ApprovalLookupPage.test.ts`)
- [x] `npm run lint`, `npm run typecheck`, `npm test` green
- [ ] On test, a real reference shows its erxs and approvals. Owner step: open `/wasfaty/erxs?ref=<a real reference>` and `/wasfaty/approvals?ref=…` on the test host as a holder of `WasfatyErxList:03` / `WasfatyAprList:03`; confirm an unknown reference reads "nothing found" (5011 assumes the service answers 200 `[]`).

## Boundaries

- A new area under the feature-structure rule: `features/wasfaty/<feature>`. Import boundaries are
  lint-enforced (`npm run lint`). i18n is English and Arabic.
- There is no flag. The page shows to holders of the WPF screen's grant; WPF stays live until BackOffice 5016
  retires its menu row.

## Done when

The four tests are green and `npm run lint` passes. On test, a real reference shows its erxs and approvals.

## Blocked by

- BackOffice 5011 — the look-up endpoints.

## Comments

- 2026-12-09 (build, branch `oms5005-1066`): the area is `features/wasfaty/<feature>` (one feature per screen, spec D3):
  `erxs` (ns `wasfaty-erxs`, which also holds the group label `menu.group`) and `approvals` (ns `wasfaty-approvals`).
  Shared pieces in `src/core/wasfaty/`: `access.ts` (a predicate for each of the seven screen grants; all seven `:03` keys
  added to `SCREEN_KEYS`), `routes.ts`, `lookup.ts` (the one reading of nothing found / did not answer / not configured),
  `ReferenceSearch`, `LookupStateNotice`, Excel export. Wire readers in `src/core/models/wasfaty-inquiry.ts`.
  Menu group `layout/menu-wasfaty.ts`, placed LAST (the HungerStation, Deliverect and Insurance-rules position tests moved
  by one); routes `app/wasfaty-routes.tsx`, mounted once in `app/router.tsx`.
- The look-up lives in the address (`?ref=&open=<row id>`); the drill-down opens under the list. A "did not answer"
  stays on screen until Search is pressed again (`retryOnMount: false`): a down service is not re-asked on every mount.
- The approval drill-down reads the embedded model; only a row without one asks `WasfatyWeb/Aprs/{id}/View`. Read-only:
  WPF's Request approval / Claim submission / Print stickers stubs are not copied.
- The Excel file is the rows as read (all of them), not the grid's current filter/sort.
