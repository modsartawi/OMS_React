---
status: open
spec: BackOffice 5005
blocked-by: BackOffice 5012, 1066
---

# 1067 — The item block list filters by store and item, and an item block file is previewed before it is applied

Spec: BackOffice 5005, *Wasfaty moves to the web*. Built from `C:\Playground\oms-react` (this workspace).

## What to build

Two pages in the Wasfaty area:
- **Item block list** (`WasfatyItemBlockInquiry`): every store × item block with who and when, a filter by store
  and item, and Excel export.
- **Item block import** (`WasfatyItemBlockImport`):
  - upload the tab-separated file, or paste from Excel;
  - **Preview** shows the block and unblock counts and the invalid rows with their reasons;
  - **Apply** is enabled only on a clean preview, and shows a result per row;
  - the row cap is stated on the page.

## Spine reach

UI over BackOffice 5012

## Proof (→ `tdd` red-green cycles)

- [ ] `ItemBlockImport_ApplyDisabledUntilACleanPreview` · vitest
- [ ] `ItemBlockImport_PastedRows_SameAsFile` · vitest
- [ ] `ItemBlockList_FiltersByStoreAndItem` · vitest

## Boundaries

- A new area under the feature-structure rule: `features/wasfaty/<feature>`. Import boundaries are
  lint-enforced (`npm run lint`). i18n is English and Arabic.
- There is no flag. The page shows to holders of the WPF screen's grant; WPF stays live until BackOffice 5016
  retires its menu row.

## Done when

The tests are green and lint passes. On test, a paste previews, then applies.

## Blocked by

- BackOffice 5012 — the endpoints.
- [1066](1066-wasfaty-area-erx-and-approval-look-ups-by-reference.md) — the Wasfaty area.
