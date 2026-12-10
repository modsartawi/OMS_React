---
status: proving
spec: BackOffice 5059
blocked-by: BackOffice 5063, 1084
---

# 1085 — Wasfaty stores and staff: delete a login after typing its code

Spec: BackOffice 5059, *Wasfaty store and staff logins are listed, created, uploaded and deleted on the web*. Built
from `C:\Playground\oms-react`, on the Wasfaty stores and Wasfaty staff pages of 1068.

## What to build

A **Delete** action in the login form opens a dialog that asks for the code to be typed again. The Delete button stays
disabled until the typed code matches. Afterwards the list refreshes, with a "Deleted" toast. Refusals use the
`WFL-00005` / `WFL-00006` messages.

## Proof

- [x] `deleteNeedsTheCodeTyped`
- [x] `deleteSendsTheConfirmationAndRefreshesTheList`
- [x] `deleteRefusalIsShown`

## Done when

Tests green; a test login is deleted on production (BackOffice 5065).

## Comments

**Built (2026-12-10, branch `t1085`, repo `E:\Projects\OMS_React` — the ticket's `C:\Playground\oms-react` is stale).**
An existing login's form (stores and staff) carries **Delete**; it opens `core/wasfaty/LoginDeleteDialog.tsx` (the app's
`Modal`, no browser confirm) that asks for the code again. Delete stays disabled until `deleteConfirmed` (trimmed,
case-blind, as door 5063 compares) matches; the text goes to `DELETE WasfatyWeb/{Stores|Staff}/{code}` as typed in
`{ confirm }`. Afterwards the page returns to the same list, every list page is re-asked, the login's read is forgotten
(`core/wasfaty/login-deleted.ts`) and a "Deleted" toast shows. `WFL-00005` / `WFL-00006` show in the dialog in the page's
words (EN + AR). Proofs: `WasfatyStoreDelete.test.ts` / `WasfatyStaffDelete.test.ts` (mutation-checked). **Waits for
production:** a test login deleted on production (BackOffice 5065).
