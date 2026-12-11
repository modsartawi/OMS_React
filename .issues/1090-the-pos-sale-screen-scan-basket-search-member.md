---
status: open
spec: BackOffice 5164
blocked-by: 1089, BackOffice 5170
---

# 1090 — The POS sale screen scans with a wedge scanner, shows the basket, searches by name and attaches a member

Spec: BackOffice 5164 (`.issues/5164-browser-pos-first-version-cash-sale-spec.md` in BackOffice). Map: BackOffice 5154.

## What to build

- **Layout:** the scan box on top, the basket table in the middle, the selected or last-scanned item large under
  it, and a right column with the member, totals and Pay at the bottom. Arabic mirrors.
- **The scanner:** a keyboard wedge caught anywhere on the page. A burst of 4 or more characters with gaps under
  40 ms, ending in Enter or Tab, is a scan. GS (U+001D) is kept for GS1. On Android a hidden `inputmode="none"` sink
  stops the soft keyboard.
- **The basket:** scans queue in order, a rescan adds one, and a failed scan shows Retry. Change quantity and void
  work from the table.
- **Name search** runs on the server as the pharmacist types.
- **Member by mobile.**
- **Every figure on screen comes from the server's answer.** The page never computes a price or total.

## Spine reach

UI

## Proof (→ `tdd` red-green cycles)

- [ ] `wedge: fast burst + Enter is a scan, slow typing is not` · Vitest
- [ ] `wedge: GS is kept in a GS1 scan` · Vitest
- [ ] `twelve fast scans land once each in order` (mocked server) · Vitest
- [ ] `sale screen fits every target size in en and ar` · Vitest + layout check

## Boundaries

—

## Done when

On a dev SIS.Api, scanning, searching and attaching a member work in both languages with no page scroll.

## Blocked by

[1089](1089-the-pos-app-shell-pairing-sign-in-and-lock.md), BackOffice 5170
