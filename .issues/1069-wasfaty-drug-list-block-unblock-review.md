---
status: open
spec: BackOffice 5005
blocked-by: BackOffice 5014, 1066
---

# 1069 — A drug on the Wasfaty drug list is blocked, unblocked and marked reviewed

Spec: BackOffice 5005, *Wasfaty moves to the web*. Built from `C:\Playground\oms-react` (this workspace).

## What to build

**Wasfaty drug list** page (`WasfatyItemMaster`):
- the Wasfaty item master, with its blocked and reviewed state;
- search and filter;
- **Block**, **Unblock** and **Review** on the selected drug, each enabled only when it applies;
- Excel export.

## Spine reach

UI over BackOffice 5014

## Proof (→ `tdd` red-green cycles)

- [ ] `WasfatyDrugList_BlockOnlyOnAnUnblockedDrug` · vitest
- [ ] `WasfatyDrugList_ReviewUpdatesTheRow` · vitest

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
