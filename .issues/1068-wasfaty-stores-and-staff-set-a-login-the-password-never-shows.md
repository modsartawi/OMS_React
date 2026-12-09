---
status: open
spec: BackOffice 5005
blocked-by: BackOffice 5013, 1066
---

# 1068 — A store's and a pharmacist's Wasfaty login are set, and the password never shows

Spec: BackOffice 5005, *Wasfaty moves to the web*. Built from `C:\Playground\oms-react` (this workspace).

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

- [ ] `WasfatyStore_PasswordFieldNeverPrefilled` · vitest
- [ ] `WasfatyStore_BlankPassword_SentAsKeep` · vitest
- [ ] `WasfatyStaff_NotAnEmployee_ShowsTheRefusal` · vitest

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
