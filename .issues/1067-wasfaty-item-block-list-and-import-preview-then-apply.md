---
status: proving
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

- [x] `ItemBlockImport_ApplyDisabledUntilACleanPreview` · vitest
- [x] `ItemBlockImport_PastedRows_SameAsFile` · vitest
- [x] `ItemBlockList_FiltersByStoreAndItem` · vitest
- [ ] On test, a paste previews, then applies. Owner step: walk it on the test host against the dev Wasfaty DB (needs BackOffice 5012 deployed).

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

## Comments

- Built by 1067 (branch `oms5005-1067`). Pages: `/wasfaty/item-blocks` → `features/wasfaty/item-blocks/ItemBlockListPage.tsx`
  (ns `wasfaty-item-blocks`, `canViewItemBlocks`, address `?store=&item=`, no filter = every block; Excel via the shared
  `core/wasfaty` export) and `/wasfaty/item-block-import` → `features/wasfaty/item-block-import/ItemBlockImportPage.tsx`
  (ns `wasfaty-item-block-import`, `canImportItemBlocks`). Wire readers `core/models/wasfaty-item-blocks.ts`.
- The file's text fills the same box a paste does, so both send the same `{ text }`; a UTF-8 (BOM or not) or Excel
  "Unicode Text" (UTF-16LE) file reads as the paste of the same cells. Any edit drops the preview: Apply needs a clean
  preview of the very text on screen, with at least one row, not yet applied.
- The cap (5,000, the preview's own `cap` when sent) is stated on the page and the box counts its rows (over-cap flagged).
- Proof: 3 named tests + extras; mutation-checked (dirty preview enabling Apply, a stale preview after an edit, a dropped
  item filter). `npm test`, `npm run typecheck`, `npm run lint` green.
