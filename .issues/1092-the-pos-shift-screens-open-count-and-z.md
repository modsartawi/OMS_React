---
status: open
spec: BackOffice 5164
blocked-by: 1089, BackOffice 5171
---

# 1092 — The POS shift screens open the shift with a supervisor, count each drawer blind and print the Z

Spec: BackOffice 5164 (`.issues/5164-browser-pos-first-version-cash-sale-spec.md` in BackOffice). Map: BackOffice 5154.

## What to build

- **Shift open:** the float, plus the supervisor's credentials on the same screen.
- **No shift open:** the sale screen says so and does not offer Scan.
- **Count:** the seat's drawer is counted blind, and the expected figure is never shown.
- **The Z:** shown and printed (80 mm) after close.
- **Languages:** both, at every target size.

## Spine reach

UI

## Proof (→ `tdd` red-green cycles)

- [ ] `count screen never shows the expected cash` · Vitest
- [ ] `no open shift: scan box disabled with the message` · Vitest
- [ ] `shift screens fit every target size in en and ar` · Vitest + layout check

## Boundaries

—

## Done when

A shift opens, is counted and closes with a printed Z against a dev SIS.Api.

## Blocked by

[1089](1089-the-pos-app-shell-pairing-sign-in-and-lock.md), BackOffice 5171
