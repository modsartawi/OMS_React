---
status: open
spec: E:\Projects\BackOffice\.issues\4791-forecast-and-cover-days-a-test-bench-an-average-that-ignores-out-of-stock-days-speed-class-spec.md
blocked-by: BackOffice 4795, 4797, 4798, 4799
---

# 1050: Command center: forecast accuracy in the supply room, and proposals marked by their source

Spec: BackOffice 4791, "Forecast and cover days: a test bench, an average that ignores out-of-stock days, speed classes, and cover proposed from class, grade and the calendar".

## What to build

The supply room gains a section: forecast error and bias per speed class for each warehouse, with 13 weeks behind it and 'not available yet' under 28 days. The change requests list of demand planning marks a proposed request with its source (cover targets, an event, a promotion) and shows the bench score or the factor behind it.

## Proof

- [ ] The section is absent when the route does not return it
- [ ] Bias reads 'ordered too much' or 'too little' in words
- [ ] A proposed change request shows what proposed it
- [ ] No colour carries meaning alone
- [ ] Arabic and English, right to left
- [ ] No hard-coded text; both locale files carry every label

## Done when

The pages work against a local SIS.Api with the switches on, and the boxes are ticked.
