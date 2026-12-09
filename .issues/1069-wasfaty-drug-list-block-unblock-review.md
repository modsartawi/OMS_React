---
status: proving
spec: BackOffice 5005
blocked-by: BackOffice 5014, 1066
---

# 1069 — A drug on the Wasfaty drug list is blocked, unblocked and marked reviewed

Spec: BackOffice 5005, *Wasfaty moves to the web*. Built from `E:\Projects\OMS_React` (this workspace).

## What to build

**Wasfaty drug list** page (`WasfatyItemMaster`):
- the Wasfaty item master, with its blocked and reviewed state;
- search and filter;
- **Block**, **Unblock** and **Review** on the selected drug, each enabled only when it applies;
- Excel export.

## Spine reach

UI over BackOffice 5014

## Proof (→ `tdd` red-green cycles)

- [x] `WasfatyDrugList_BlockOnlyOnAnUnblockedDrug` · vitest (`features/wasfaty/drugs/WasfatyDrugListPage.test.ts`; mutation-checked)
- [x] `WasfatyDrugList_ReviewUpdatesTheRow` · vitest (same file; mutation-checked)
- [ ] On test, a drug is blocked, unblocked and reviewed. Owner step: walk `/wasfaty/drugs` on test against the real `dbo.WasfatyItemView` + `sp_ItemAction` (BackOffice 5016).

## Boundaries

- A new area under the feature-structure rule: `features/wasfaty/<feature>`. Import boundaries are
  lint-enforced (`npm run lint`). i18n is English and Arabic.
- There is no flag. The page shows to holders of the WPF screen's grant; WPF stays live until BackOffice 5016
  retires its menu row.

## Done when

The tests are green and lint passes. On test, a drug is blocked, unblocked and reviewed.

## Blocked by

- BackOffice 5014 — the endpoints.
- [1066](1066-wasfaty-area-erx-and-approval-look-ups-by-reference.md) — the Wasfaty area.

## Comments

- 2026-12-09 (built): page `/wasfaty/drugs` → `features/wasfaty/drugs/WasfatyDrugListPage.tsx` (ns `wasfaty-drugs`,
  `canManageWasfatyDrugs` = `WasfatyItemMaster:03`); wire reader `core/models/wasfaty-drugs.ts` (`WDL-00001..04`).
  Search (words across ids, codes, names) and an All / Blocked / Needs review filter run client-side over the whole
  list; the address holds `?q=&show=&drug=&item=` (row key drugId+itemNumber). An action's answer replaces that drug's
  rows in place; a `WDL-*` refusal shows in the page's words and re-reads the list. Excel = the rows shown (search +
  filter applied), every view column. WPF "All Reviewed" is not built (not in this ticket; 5014 has no door for it).
  `npm test` 1328 files / 16069 tests, typecheck, lint green.

