---
status: open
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

- [ ] `previewShowsEachOutcomeAndNoPassword`
- [ ] `applySendsTheSameFileAndHash`
- [ ] `refusedRowsDownloadHasNoPasswordColumn`
- [ ] i18n keys test

## Done when

Tests green; a 3-row file is uploaded on production (BackOffice 5065).
