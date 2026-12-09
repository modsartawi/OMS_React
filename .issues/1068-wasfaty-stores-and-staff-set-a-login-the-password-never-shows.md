---
status: proving
spec: BackOffice 5005
blocked-by: BackOffice 5013, 1066
---

# 1068 — A store's and a pharmacist's Wasfaty login are set, and the password never shows

Spec: BackOffice 5005, *Wasfaty moves to the web*. Built from `C:\Playground\oms-react` (this workspace; `E:\Projects\OMS_React` on the build box).

## What to build

Two pages in the Wasfaty area:
- **Wasfaty stores** (`WasfatyStore`): enter a store code (or an EPHP licence) and see the username, sender id
  and "password set" or "not set". Save it.
- **Wasfaty staff** (`WasfatyStaff`): enter a staff id and see the employee's name, clinician id, username and
  "password set" or "not set". Save it.

On both pages:
- the **password field is never pre-filled**, and its hint says "leave blank to keep the current password";
- server refusals (unknown store, not an employee, empty clinician id, missing fields) show inline.

## Spine reach

UI over BackOffice 5013

## Proof (→ `tdd` red-green cycles)

- [x] `WasfatyStore_PasswordFieldNeverPrefilled` · vitest (`features/wasfaty/stores/WasfatyStorePage.test.ts`)
- [x] `WasfatyStore_BlankPassword_SentAsKeep` · vitest (same file)
- [x] `WasfatyStaff_NotAnEmployee_ShowsTheRefusal` · vitest (`features/wasfaty/staff/WasfatyStaffPage.test.ts`)
- [ ] On test, a store and a staff member are set and the password never appears. **Owner step:** walk both pages on test against BackOffice 5013's doors (needs the real Wasfaty DB procs).

## Boundaries

- A new area under the feature-structure rule: `features/wasfaty/<feature>`. Import boundaries are
  lint-enforced (`npm run lint`). i18n is English and Arabic.
- There is no flag. The page shows to holders of the WPF screen's grant; WPF stays live until BackOffice 5016
  retires its menu row.

## Done when

The tests are green and lint passes. On test, a store and a staff member are set and the password never appears.

## Blocked by

- BackOffice 5013 — the endpoints.
- [1066](1066-wasfaty-area-erx-and-approval-look-ups-by-reference.md) — the Wasfaty area.

## Comments

**Built (2026-12-09, branch `oms5005-1068`).** Two pages in the Wasfaty area, each its own feature + namespace (en + ar):
`/wasfaty/stores` (`features/wasfaty/stores`, `wasfaty-stores`, `canManageWasfatyStores`) and `/wasfaty/staff`
(`features/wasfaty/staff`, `wasfaty-staff`, `canManageWasfatyStaff`). The code being edited lives in the address
(`?code=`). Shared pieces in core: `core/models/wasfaty-login.ts` (wire readers keep ONLY the agreed fields, so a stray
`password` could never reach the cache or the screen; `WFL-00001..00004`), `core/wasfaty/login.ts` (address, refusal code),
`LoginPasswordField.tsx` (type password, `autoComplete="new-password"`, never seeded, cleared after a save, hint
"Leave blank to keep the current password.", "A password is set." / "No password is set.") and `LoginRefusal.tsx`
(known `WFL` codes worded by the page, anything else the server's words, inline for both the read and the save).
A blank password is sent as `password: ""` (the contract's keep), user name / sender id / clinician trimmed, the password
sent exactly as typed. A refusal on the read is not re-asked on mount; Open re-asks. Mutation-checked: dropping an empty
password from the body, pre-filling the field, and losing the refusal code each turn a named test red.
`npm test` 1325 files / 16042 tests, `npm run typecheck`, `npm run lint` green.
