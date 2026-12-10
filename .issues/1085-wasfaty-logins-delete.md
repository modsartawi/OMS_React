---
status: open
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

- [ ] `deleteNeedsTheCodeTyped`
- [ ] `deleteSendsTheConfirmationAndRefreshesTheList`
- [ ] `deleteRefusalIsShown`

## Done when

Tests green; a test login is deleted on production (BackOffice 5065).
