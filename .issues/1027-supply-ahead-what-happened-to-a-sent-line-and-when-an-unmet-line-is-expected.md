---
status: wontfix
spec: E:\Projects\BackOffice\.issues\4714-supply-ahead-the-order-counts-stock-on-the-way-and-every-unsent-line-gets-a-date-spec.md
blocked-by: BackOffice 4720, BackOffice 4723
---

# 1027: Supply ahead: what happened to a sent line, and when an unmet line is expected

**Wontfix: duplicate of [1021](1021-demand-planning-unmet-demand-shows-where-a-sent-line-stopped-and-when-it-is-expected.md).** Minted 2026-12-04 by mistake before the existing web tickets of spec 4714 were seen on main; build 1021.

Spec: BackOffice 4714, "Supply ahead: the order counts stock on the way, and every unsent line gets a date".

## What to build

A Delivery page for a warehouse and day: the outcome record's delivery states (awaiting, issued, received, issued short, not delivered) with counts and units, and the lines behind each: ordered, issued and received quantities with their dates. Unmet lines (not sent, sent reduced, not delivered) show "expected on" and the purchase order it relies on, or "no delivery expected". The date is a forecast: the label always says expected, never promised or due.

The routes come from: BackOffice 4720 (the record follows a sent line to the shelf) and BackOffice 4723 (every unsent or undelivered line gets an expected date).

## Proof

- [ ] Hidden without the view grant; hidden when the server answers 404 (switch off)
- [ ] Every delivery state has a plain label in both languages
- [ ] The date is labelled "expected on" in both languages, never as a commitment
- [ ] Unmet demand totals include not delivered and the short part of issued short
- [ ] Arabic and English, right to left
- [ ] No hard-coded text; both locale files carry every label

## Done when

The page works against a local SIS.Api with the switches on, and the boxes are ticked.
