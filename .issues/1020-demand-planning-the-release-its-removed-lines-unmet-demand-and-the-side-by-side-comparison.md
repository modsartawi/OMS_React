---
status: open
spec: E:\Projects\BackOffice\.issues\4700-demand-planning-in-the-back-office-the-auto-order-runs-on-the-server-is-released-from-the-web-spec.md
blocked-by: BackOffice 4706, BackOffice 4709, BackOffice 4710
---

# 1020: Demand planning: the release, its removed lines, unmet demand and the side-by-side comparison

Spec: BackOffice 4700, "Demand planning in the back office: the auto order runs on the server, is released from the web, and every line is accounted for".

## What to build

A Release page for a run: the wave code, the lines sent and the lines removed with their reasons, confirm, and the file. An Unmet demand page: by warehouse and day, top items, top stores, where another warehouse held the stock. A Comparison view for a warehouse in shadow: only ours, only theirs, quantity differences, unexplained first.

The routes come from: BackOffice 4706 (The release applies the desktop step's rules and saves every line's outcome); BackOffice 4709 (A day's release is compared with what the desktop step sent, per warehouse); BackOffice 4710 (Unmet demand is read by warehouse, item and store, and reaches the command center).

## Proof

- [x] Confirm asks once and cannot be pressed twice
- [x] A warehouse that is Off shows no Release
- [x] Every reason has a plain label in both languages
- [x] Help updated (or why not)
- [x] No hard-coded text; both locale files carry every label

## Done when

The page works against a local SIS.Api with the switches on, and the boxes are ticked.

## Comments

**Built 2026-12-04 (branch spec/4700-demand-planning), against BackOffice 4706/4708/4709/4710 (a3e8af5c5).** Status stays
open until the walk against a local SIS.Api with a warehouse's `DemandPlanning:Release:<wh>` in `Shadow`.

- `ReleasePage` at `/demand-planning/runs/:runId/release`, linked from a run's order ("Release") only for a regular run of
  a warehouse in `Shadow` or `On` (or one already released). Wave code (the server's rule: 1-20 letters, digits, `-`,
  `_`), Preview (the counts, every reason with its count and plain label, the removed lines), then Release… which asks
  once; the answer is guarded by a ref as well as `disabled`, so a double click sends one release. Once released: who,
  when, wave, the counts, the lines (removed only or all, by reason) and the file (`DemandPlanning:02`). A warehouse that
  is `Off` says so and offers nothing.
- `UnmetPage` at `/demand-planning/unmet`: by warehouse and day, the top items with the stores they hurt most, and the
  lines another warehouse held the stock for. Default range: the week ending the day before yesterday (the last judged day).
- `ComparisonPage` at `/demand-planning/comparison`: warehouse and day, the totals sentence, the lines unexplained first
  (the server's order) with the difference, our reason and SAP's order numbers.
- Labels: every reason, outcome, mode, method, sharing rule, comparison kind and release block in en and ar, pinned by
  `i18n-keys.test.ts`.
- Help: the BackOffice article `14-demand-planning` (both languages) carries these pages in its `screens`, so the page
  drawer opens it here; no web-side help change.
- Proof: `release.test.ts` (when Release can be pressed and shown, reasons, shares, days), typecheck, lint, vitest;
  `tools/demand-planning-release-drive.mjs` 42/42 in LTR and RTL (Off: no link, no Preview; preview totals and labels;
  asks once; a double click on the answer = one POST; the file's name and bytes; no Preview without the release grant;
  unmet's three tables; the comparison's totals, unexplained first). The order and runs drives still pass (28/28, 42/42).
