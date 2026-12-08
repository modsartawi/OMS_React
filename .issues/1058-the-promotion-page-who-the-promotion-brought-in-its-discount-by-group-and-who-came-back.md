---
status: open
spec: E:\Projects\BackOffice\.issues\4952-the-shopper-reading-every-member-gets-a-nightly-behaviour-record-and-a-group-and-a-promoti-spec.md
blocked-by: BackOffice 4956, 4957
---

# 1058: The promotion page: who the promotion brought in, its discount by group, and who came back

Spec: BackOffice 4952, "The shopper reading".

## What to build

On the promotion results page, a section 'Buyers': member buyers and buyers with no member; the four classes as counts and shares; the discount and sales by frequency group and by promotion group; and 'came back at the regular price' with its state in words (measured, too early, no regular-price period). Each group's definition is shown from the server's text. A line says that the reading cannot tell whether the sale needed the promotion.

## Proof

- [ ] The section is absent when the read does not return it
- [ ] 'Fewer than 20' is shown as words, never as a number
- [ ] Too early and no regular-price period are words, not zeros
- [ ] No colour carries meaning alone
- [ ] Arabic and English, right to left
- [ ] No hard-coded text; both locale files carry every label

## Done when

The pages work against a local SIS.Api with the switches on, and the boxes are ticked.
