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

- [x] Two methods are compared in one table with the better figure named in words
- [x] A refused period shows the date the history starts
- [x] The page says the bench changes no order
- [x] With a mode Off the why page shows nothing new
- [x] Arabic and English, right to left
- [x] No hard-coded text; both locale files carry every label

## Done when

The pages work against a local SIS.Api with the switches on, and the boxes are ticked.

## Comments

**Built (2026-12-05, branch t1049; backend route on BackOffice branch t1049).**

- Test bench: `/demand-planning/bench` (`runs/BenchPage.tsx`, menu leaf under Order, behind `DemandPlanning:03`; the start form
  `:06`). Start (warehouse, first and last day, methods as chips: today's calculation, in-stock days, shelf minimum), the latest
  runs (polled while one waits or replays), one run (`?run=`) with its scores: the methods side by side in one table, a row per
  figure and a "Better" column naming the method in words (`bench.ts` `compareTotals`; less is better for empty-shelf days, units
  short, stock value, units held and days of stock; units and lines ordered are shown, not judged), the goal sentence
  (`verdict`: fewest empty-shelf days and the stock value change beside it — spec: same stock value, fewer empty-shelf days), and
  the same by speed class or by category for a chosen figure (`compareByGroup`: the server keeps class x category cells and a
  total, so a group sums its cells; its days of stock are worked out from its own stock and sale). The page says the bench
  changes no order and that deliveries are assumed on time and in full. `DP-BENCH-HISTORY` shows `historyFrom` and `neededFrom`
  (`benchRefusal`). 404 = `DemandPlanning:Forecast:Bench` off, said plainly.
- Speed classes: a store's counts by class of the latest night on the bench page (`GET DemandPlanning/SpeedClasses?store=`). Codes
  fast/medium/slow/rare/none/new shown with the labels Daily/Weekly/Monthly/Rarer/No sale/New and the code beside (O26,
  `SpeedClassName.tsx`); never called a grade or a health class (a test pins it).
- Why: the place facts gain the line's speed class (`why.speedClass`); the average step a sub-line with the average used, its
  days, the out-of-stock days and units left out and what the other average would order (`lastLine.average`); the quantity step
  "ordered to its shelf minimum" (or, in Shadow, what it would order) and whether a rule or one pack set it (`lastLine.shelfMinimum`).
  Each is null with its mode Off, and the page then shows nothing new (`forecast-why.ts`).
- Comparison: a third section, `ShadowDifferences.tsx`, over the new BackOffice route `GET DemandPlanning/Forecast/ShadowDifferences
  ?warehouse=&day=`: per mode (average, slow items) the latest run of the day in Shadow or On, the totals (lines, units today and
  new, higher, lower, failed stores) and the 200 largest differing lines. Not drawn on a 404 (no warehouse leaves Off) or when no
  run of the day ran a mode.
- Models `src/core/models/demand-planning-forecast.ts`; optional `Run.averageMode/slowItemsMode`, `DpLastLine.average/shelfMinimum`,
  `DpWhyView.speedClass` (absent = an older server = nothing new).
- Tests: `bench.test.ts`, `forecast-why.test.ts`, `shadow-differences.test.ts`, `bench-i18n.test.ts`, routes and menu tests.
  `npm run typecheck`, `npm run lint`, `npm test` green (1219 files, 15046 tests).
- Drive `tools/demand-planning-bench-drive.mjs` (stubbed SIS.Api, LTR and RTL, 50/50): the boxes above are ticked off it — the two
  methods in one table with "In-stock days is better", the refusal naming 2025-03-01, "The bench changes no order", why with every
  mode Off drawing no speed class / average / shelf line, the document right to left with no raw key, and the shadow totals.
  Screenshots looked at.

**Not done:** no live walk against a local SIS.Api with the switches on (the "Done when" line): the drive uses a stub of the
routes' shapes as the server classes define them. Arabic is proven by the locale files (mirror test + `bench-i18n.test.ts`) and
RTL layout; the app itself still runs `lng: 'en'`.

**Review fixes** (code review of spec4791, commit af5325a4): the bench verdict is now set against the first method strictly
worse than the best (a tie no longer reads "0 fewer empty-shelf days"; no verdict when none is worse), and a compared method
holding no stock value gives an unknown change with its own sentence (`bench.verdict.unknown`) instead of "with the same stock
value". Why this quantity says the out-of-stock days as what the in-stock average *would* leave out
(`why.forecast.wouldLeaveOut`) unless the in-stock average ordered. By category, the server's `(unclassified)` reads "No
category" and names sit in `<bdi>`; an unknown speed-class code sorts after the known ones. Tests first in `bench.test.ts`,
`forecast-why.test.ts`, `bench-i18n.test.ts`; the bench drive's days-left-out check follows the new sentence (50/50). `npm test`
1224 files / 15078 tests, typecheck and lint clean.
