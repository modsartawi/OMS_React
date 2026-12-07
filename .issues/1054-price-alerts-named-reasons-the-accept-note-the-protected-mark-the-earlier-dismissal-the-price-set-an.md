---
status: proving
spec: E:\Projects\BackOffice\.issues\4922-the-business-s-decisions-recorded-and-used-protected-list-reasons-history-beside-a-proposal-spec.md
blocked-by: BackOffice 4923, 4925, 4926, 4927, 4928, 4929
---

# 1054: Price alerts: named reasons, the accept note, the protected mark, the earlier dismissal, the price set and its result, and the history

Spec: BackOffice 4922, "The business's decisions, recorded and used".

## What to build

On the alert page and the comparison. The dismiss dialog lists the reasons the server returns, in the reader's language, and asks for a note on 'other'. The accept dialog offers an optional note. A protected product shows a mark with who, when and why, and still shows its prices. An alert that came back after a dismissal says when and why it was dismissed. An accepted alert shows the price proposed beside the price set, 'accepted, not changed' when that is so, and after eight weeks the result with the words 'a reading, not proof' or the reason it cannot be measured. A panel shows what was decided before for this product and then for its brand in the sub-category. A category manager can protect the product from the alert.

## Proof

- [x] A dismissal cannot be saved without a reason, or 'other' without a note
- [x] An accept saves with an empty note
- [x] A retired reason is not offered and still reads on an old alert
- [x] The history panel says in words when there is none
- [x] A row by another person shows no name
- [x] Each part is absent when its route does not return it
- [x] No colour carries meaning alone
- [x] Arabic and English, right to left
- [x] No hard-coded text; both locale files carry every label

- [x] Help updated: BackOffice branch `w1054-help` (12-price-command-center `#decide`, new `#decisions`, the drill-down's
  mark; 99-whats-new 2026-12-08), English and Arabic

## Built (w1054)

- Tests: `alerts.test.ts` (server reasons, STRATEGIC refused, accept note), `alert-decisions.test.ts` (every part, absent
  when not returned, the history's empty words and hidden names, Arabic), `i18n-keys.test.ts`. Drive
  `tools/price-command-center-drive.mjs` 54/54 against stubs (`DRIVE_CHANNEL=msedge`).
- Left: the live walk against a local SIS.Api with the switches on (`PriceWatch:Decisions:Protected/Memory/Outcome/History`).

## Done when

The pages work against a local SIS.Api with the switches on, and the boxes are ticked.
