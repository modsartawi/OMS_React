---
status: proving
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

- [x] `opensOnTheList` — rows, badge, paging · vitest (`features/wasfaty/stores/WasfatyStoreList.test.ts`, `features/wasfaty/staff/WasfatyStaffList.test.ts`)
- [x] `newLoginSaysThePasswordIsRequired` · same files (mutation-checked: an always-"leave blank" hint turns both red)
- [x] `rowClickOpensTheForm` · same files
- [x] `exportCallsTheExportRoute` · same files
- [x] i18n keys test (EN/AR) · `features/wasfaty/{stores,staff}/i18n-keys.test.ts`

## Done when

Tests green and the list is walked on production (BackOffice 5065).

## Comments

**Built (2026-12-10, branch `t1084`, repo `E:\Projects\OMS_React` — the ticket's `C:\Playground\oms-react` is stale).**
Both pages open on the list (`?q=&page=` in the address; `?code=` opens the form, `?new=1` opens the code box with
**Check**). Shared pieces in core: `core/wasfaty/LoginList.tsx` (filter, New, Export, table with a password-set badge,
`GridPager`; a row and its code link open the form keeping `q`/`page` for **Back to the list**), `use-login-export.ts`
(the server's xlsx via `api.blob`, saved with `saveBlob`), the list readers in `core/models/wasfaty-login.ts` (no
password field kept), and `LoginPasswordField` now says "Required for a new login." whenever no password is stored.
Codes, user names, sender ids and clinician ids are `Ltr`; names `<bdi>`. A save refreshes the list's reads. Not under
`/analytics`, so the help-update rule does not apply. `npm test` 1347 files / 16228 tests, `typecheck`, `lint` green.
**Waits for production:** the list walked on production (BackOffice 5065).
