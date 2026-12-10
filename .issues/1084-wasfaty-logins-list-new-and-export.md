---
status: open
spec: BackOffice 5059
blocked-by: BackOffice 5062
---

# 1084 — Wasfaty stores and staff: the page opens on the list, with New and Export

Spec: BackOffice 5059, *Wasfaty store and staff logins are listed, created, uploaded and deleted on the web*. Built
from `C:\Playground\oms-react`, on the Wasfaty stores and Wasfaty staff pages of 1068.

## What to build

- Both pages open on the list (BackOffice 5062): filter box, paged table, and a password-set badge.
  - Click a row to open the existing form for that code.
  - **Export to Excel** exports the filtered list.
- **New store login** / **New staff login** opens the form empty. You type the code and press Check (store or
  employee lookup, as today), then fill the rest.
- For a login with no stored password, the password field says **"Required for a new login"** and never "Leave blank
  to keep the current password" (bug seen on production 2026-12-10).
- EN and AR locales; the codes, user names and sender ids stay LTR.

## Proof

- [ ] `opensOnTheList` — rows, badge, paging
- [ ] `newLoginSaysThePasswordIsRequired`
- [ ] `rowClickOpensTheForm`
- [ ] `exportCallsTheExportRoute`
- [ ] i18n keys test (EN/AR)

## Done when

Tests green and the list is walked on production (BackOffice 5065).
