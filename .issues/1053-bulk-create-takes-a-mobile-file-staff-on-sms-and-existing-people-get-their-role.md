---
status: done
spec: —
blocked-by: —
---

# 1053: Bulk create takes a mobile file: staff on SMS, and existing people get their role

Owner ask 2026-12-06: the Ua Users "Bulk create…" dialog was email-only (External identities). The inventory team
(BackOffice 4198, role `INVENTORY_TEAM`) came as a sheet of staff with mobiles —
`CustomerID, CustomerName, Mobile, Role` — and almost all of them already have an identity, which the email door
skips whole, role included.

## Decisions (owner, 2026-12-06)

- Same dialog. The file decides: an **Email** column = the email door, unchanged; a **Mobile** column and no Email =
  the mobile door. Header aliases added for `CustomerID` / `CustomerName` / `Mobile` / `Phone` / …
- **New id:** created active, channel `sms`, phone = the file's mobile as `05XXXXXXXX` (accepts `5…`, `966…`,
  `+966…`, `00966…`, spaces/dashes, Arabic-Indic digits). Anything else is blocked in the preview.
- **Existing id:** never upserted from the sheet's name. It gets the file's role (skipped when it holds it already,
  read from `AuthzAdminWeb/Users/{id}/Roles`).
- **Yes:** a missing or `00000…` placeholder number on file is filled from the file — upserted with the name and
  active flag ON FILE and no email/channel (absent = leave alone). A real number on file is never overwritten; a
  difference is a warning.
- **No:** one role per row (no `;` lists).
- A disabled identity gets the role with a warning (the server never resurrects one through the upsert).

## What was built

- `bulk-create.ts`: `BulkMode`, the Mobile column, `normalizeSaudiMobile`, `planExisting` (email → `exists`;
  mobile → `update` / `unchanged` with warnings `fillsPhone`, `phoneDiffers`, `roleHeld`, `disabled`),
  `createInput`, `fillPhoneInput`, mode-aware results CSV (`Mobile`, `Mobile on file`) and file name
  (`ua-mobile-identities-YYYY-MM-DD.csv`).
- `BulkCreateModal.tsx`: reads roles for existing people in a mobile file, the run upserts only new ids or a fill,
  "Apply N rows", Mobile / Mobile on file columns, warnings under the result.
- `api.ts`: `assignedRoles`. No server change.
- Labels: `roleFailed` → "Saved — role not assigned", `failed` → "Not saved" (true for both doors).

## Proof

- [x] `bulk-create.test.ts`: the team's own header and an Arabic name; mobile forms accepted and refused; Email wins
  over Mobile; new id on sms with no email; existing id → role only / different number kept / missing and
  placeholder filled / fill sends the on-file name and active flag and no email or channel / role held → nothing /
  unreadable roles → assign attempted / disabled flagged; results CSV and file name by mode. 93 passed in ua-admin.
- [x] Mutation-checked: filling every number (6 red) and assigning a held role (1 red).
- [x] `tsc --noEmit` clean; `npm run lint` clean.
- [ ] Not opened in a browser. Owner: upload the inventory sheet (saved as CSV UTF-8) on staging and read the preview
  before Apply.
