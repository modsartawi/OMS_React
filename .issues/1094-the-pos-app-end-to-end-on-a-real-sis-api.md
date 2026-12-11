---
status: open
spec: BackOffice 5164
blocked-by: 1091, 1092
---

# 1094 — One Playwright run sells end to end against a real SIS.Api

Spec: BackOffice 5164 (`.issues/5164-browser-pos-first-version-cash-sale-spec.md` in BackOffice). Map: BackOffice 5154.

## What to build

On a dev host with a real SIS.Api and the central POS database, one run:
- pairs a seat;
- signs in;
- opens the shift;
- scans three items;
- pays cash and completes;
- checks the receipt page;
- counts the drawer and closes with a Z.

The run then checks that the sale is in HQ `RetailTrx` as a web sale.

## Spine reach

UI / app / storage (end to end)

## Proof (→ `tdd` red-green cycles)

- [ ] `pos: pair, sign in, sell three items for cash, close the shift` · Playwright

## Boundaries

Runs against dev only.

## Done when

The Playwright run is green on the dev host.

## Blocked by

[1091](1091-the-pos-pay-screen-cash-receipt-and-drawer.md), [1092](1092-the-pos-shift-screens-open-count-and-z.md)
