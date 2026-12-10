---
status: proving
spec: BackOffice 5059
blocked-by: BackOffice 5064, 1084
---

# 1086 — Wasfaty stores and staff: upload an Excel, preview it, apply the valid rows

Spec: BackOffice 5059, *Wasfaty store and staff logins are listed, created, uploaded and deleted on the web*. Built
from `C:\Playground\oms-react`, on the Wasfaty stores and Wasfaty staff pages of 1068.

## What to build

Follows the Item block import page (1067).
- **Upload** opens a panel: **Download template**, file picker (xlsx), **Preview**.
- The preview table shows row no, code, outcome badge (new / update / unchanged / refused), the reason, and password
  *set* / *kept*, plus a count per outcome.
- **Apply N rows** sends the same file and the hash, then shows the per-row result.
- **Download refused rows** builds an xlsx in the browser from the result: no passwords, plus a reason column.
- The file stays in browser memory between preview and apply; it is never in the page address or local storage.

## Proof

- [x] `previewShowsEachOutcomeAndNoPassword`
- [x] `applySendsTheSameFileAndHash`
- [x] `refusedRowsDownloadHasNoPasswordColumn`
- [x] i18n keys test

## Done when

Tests green; a 3-row file is uploaded on production (BackOffice 5065).

## Comments

- 2026-12-10: built on `t1086` — Upload opens a panel above the list of both pages (`LoginUpload`, `src/core/wasfaty/LoginUploadPanel.tsx`; state and refused-rows sheet in `login-upload.ts`); the file stays in React state only. Proofs in `WasfatyStoreUpload.test.ts` / `WasfatyStaffUpload.test.ts` (stores and staff) and both `i18n-keys.test.ts`. Waits for production: the 3-row upload of BackOffice 5065.
