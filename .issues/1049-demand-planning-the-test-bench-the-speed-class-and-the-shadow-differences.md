---
status: open
spec: E:\Projects\BackOffice\.issues\4791-forecast-and-cover-days-a-test-bench-an-average-that-ignores-out-of-stock-days-speed-class-spec.md
blocked-by: BackOffice 4792, 4793, 4794, 4796
---

# 1049: Demand planning: the test bench, the speed class and the shadow differences

Spec: BackOffice 4791, "Forecast and cover days: a test bench, an average that ignores out-of-stock days, speed classes, and cover proposed from class, grade and the calendar".

## What to build

A page 'Test bench' in demand planning: start a run (warehouse, period, methods), a list of runs, and one run's scores as a table of methods side by side, by speed class and by category, with the sentence that deliveries are assumed on time and in full. 'Why this quantity' shows the line's speed class, the average used and the days left out, and 'ordered to its shelf minimum' where it applies. The comparison page gains the shadow differences of the two modes per warehouse.

## Proof

- [ ] Two methods are compared in one table with the better figure named in words
- [ ] A refused period shows the date the history starts
- [ ] The page says the bench changes no order
- [ ] With a mode Off the why page shows nothing new
- [ ] Arabic and English, right to left
- [ ] No hard-coded text; both locale files carry every label

## Done when

The pages work against a local SIS.Api with the switches on, and the boxes are ticked.
