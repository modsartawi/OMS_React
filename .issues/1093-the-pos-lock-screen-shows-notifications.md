---
status: open
spec: BackOffice 5164
blocked-by: 1089, BackOffice 5173
---

# 1093 — The POS lock screen shows the store's notifications with sound

Spec: BackOffice 5164 (`.issues/5164-browser-pos-first-version-cash-sale-spec.md` in BackOffice). Map: BackOffice 5154.

## What to build

The lock screen polls the store's notifications under the device identity (and listens for a Wake). It shows them
with a sound. Acting on one asks for a sign-in first.

## Spine reach

UI

## Proof (→ `tdd` red-green cycles)

- [ ] `locked: a new notification shows and sounds` · Vitest
- [ ] `locked: acting asks for sign-in` · Vitest

## Boundaries

—

## Done when

A new store notification appears with sound on a locked seat.

## Blocked by

[1089](1089-the-pos-app-shell-pairing-sign-in-and-lock.md), BackOffice 5173
