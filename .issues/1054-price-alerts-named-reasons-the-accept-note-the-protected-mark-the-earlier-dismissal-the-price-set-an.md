---
status: open
spec: E:\Projects\BackOffice\.issues\4922-the-business-s-decisions-recorded-and-used-protected-list-reasons-history-beside-a-proposal-spec.md
blocked-by: BackOffice 4923, 4925, 4926, 4927, 4928, 4929
---

# 1054: Price alerts: named reasons, the accept note, the protected mark, the earlier dismissal, the price set and its result, and the history

Spec: BackOffice 4922, "The business's decisions, recorded and used".

## What to build

On the alert page and the comparison. The dismiss dialog lists the reasons the server returns, in the reader's language, and asks for a note on 'other'. The accept dialog offers an optional note. A protected product shows a mark with who, when and why, and still shows its prices. An alert that came back after a dismissal says when and why it was dismissed. An accepted alert shows the price proposed beside the price set, 'accepted, not changed' when that is so, and after eight weeks the result with the words 'a reading, not proof' or the reason it cannot be measured. A panel shows what was decided before for this product and then for its brand in the sub-category. A category manager can protect the product from the alert.

## Proof

- [ ] A dismissal cannot be saved without a reason, or 'other' without a note
- [ ] An accept saves with an empty note
- [ ] A retired reason is not offered and still reads on an old alert
- [ ] The history panel says in words when there is none
- [ ] A row by another person shows no name
- [ ] Each part is absent when its route does not return it
- [ ] No colour carries meaning alone
- [ ] Arabic and English, right to left
- [ ] No hard-coded text; both locale files carry every label

## Done when

The pages work against a local SIS.Api with the switches on, and the boxes are ticked.
