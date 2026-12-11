---
status: open
spec: BackOffice 5164
blocked-by: 1090, BackOffice 5174
---

# 1091 — The POS pay screen takes cash, prints the receipt silently and opens the drawer after the server's yes

Spec: BackOffice 5164 (`.issues/5164-browser-pos-first-version-cash-sale-spec.md` in BackOffice). Map: BackOffice 5154.

## What to build

- **Pay:** the cash field and quick buttons (exact, common notes); the change comes from the server. Pay waits
  until every queued scan has landed. Complete is retried with the same `requestId`.
- **The receipt:** the server's receipt document rendered as an 80 mm page (`@page size 80mm`), printed with
  `window.print()` (silent on the till through the policy).
- **The drawer:** asked of the server first, then opened by the path BackOffice 5174 settles.
- **Reprint last** is marked COPY.

## Spine reach

UI / device

## Proof (→ `tdd` red-green cycles)

- [ ] `pay waits for queued scans` · Vitest
- [ ] `complete is retried with the same requestId` · Vitest
- [ ] `drawer opens only after the server says yes` · Vitest
- [ ] `receipt page is 80 mm with the QR` · Vitest

## Boundaries

Gated with BackOffice 5174.

## Done when

On the NCR till a cash sale prints silently and the drawer opens.

## Blocked by

[1090](1090-the-pos-sale-screen-scan-basket-search-member.md), BackOffice 5174 (gated on BackOffice 5161)
