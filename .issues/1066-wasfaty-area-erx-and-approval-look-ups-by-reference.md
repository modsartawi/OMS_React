---
status: open
spec: BackOffice 5005
blocked-by: BackOffice 5011
---

# 1066 — The Wasfaty area opens, and an erx or an approval is looked up by reference

Spec: BackOffice 5005, *Wasfaty moves to the web*. Built from `C:\Playground\oms-react` (this workspace).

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

- [ ] `WasfatyMenu_HiddenWithoutAnyWasfatyGrant` · vitest
- [ ] `ErxLookup_NothingFound_DiffersFromServiceDown` · vitest
- [ ] `ErxLookup_OpensOneErx_ShowsDrugsAndTradeAlternatives` (fixtures) · vitest
- [ ] `ApprovalLookup_OpensOneApproval_ReadOnly` · vitest

## Boundaries

- A new area under the feature-structure rule: `features/wasfaty/<feature>`. Import boundaries are
  lint-enforced (`npm run lint`). i18n is English and Arabic.
- There is no flag. The page shows to holders of the WPF screen's grant; WPF stays live until BackOffice 5016
  retires its menu row.

## Done when

The four tests are green and `npm run lint` passes. On test, a real reference shows its erxs and approvals.

## Blocked by

- BackOffice 5011 — the look-up endpoints.
