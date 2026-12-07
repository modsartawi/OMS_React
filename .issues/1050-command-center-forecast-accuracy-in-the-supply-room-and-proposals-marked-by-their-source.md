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

- [x] The section is absent when the route does not return it
- [x] Bias reads 'ordered too much' or 'too little' in words
- [x] A proposed change request shows what proposed it
- [x] No colour carries meaning alone
- [x] Arabic and English, right to left
- [x] No hard-coded text; both locale files carry every label

## Done when

The pages work against a local SIS.Api with the switches on, and the boxes are ticked.

## Comments

**2026-12-05 — built (branch `t1050`), stubbed-route proof; the live walk against a local SIS.Api is NOT done, so the
ticket stays open** ("Done when" asks for the pages against a local SIS.Api with the switches on).

What was built:

- **Supply room** (`src/features/analytics/command-center/`): `supply-forecast.ts` (pure) reads the room's `forecast`
  member (`DpForecastAccuracyView`, BackOffice 4799) into a section: absent / not available yet (days kept of days
  needed, kept since) / ready. `ForecastSection` in `SupplySections.tsx` draws error and bias per speed class over every
  warehouse, per warehouse and class, per class and category (never per item), and the 13 weeks behind — one night a
  week, the latest stored in it; a week with none says "No night stored this week"; a class with no point says "Not
  measured", never "Nothing sold". Bias > 0 (forecast ran over) reads "Ordered too much, by x%", < 0 "Ordered too
  little", a bias that shows as 0.0% "On the mark", null "Nothing sold". Speed classes by label and code
  (Daily/Weekly/Monthly/Rarer — O26). Not drawn for a restricted reader (the server sends none either).
- **Change requests** (`src/features/demand-planning/runs/`): `proposal-source.ts` (pure) reads `source`, `sourceRef`,
  `sourceFigures` (4795/4797/4798) into the row (`RequestRow.proposal`). The list gains "Proposed by" (cover targets / an
  event / a planned promotion / a person; an unknown code shows as itself) and "What it rests on" (the bench's
  empty-shelf days and days of stock, today against the proposal; or the factor with the event or promotion it is for;
  or the bench's note). The request page gains "What proposed it": the bench table (empty-shelf days, days of stock,
  units short, stock value) over its period, the note, the factor, the event's days, last occurrence and daily sales,
  the promotion's days, stores and the past promotions it was measured on.

Proof:

- Tests: `supply-forecast.test.ts` (bias words, absent, not yet, layout, 13 weeks), `supply-forecast-section.test.ts`
  (static render of the real page: absent when off / null / restricted; not-yet sentence with no table; bias in words;
  no colour class in the section, every bias cell carries words; Arabic RTL; every key in both files, the same keys),
  `proposal-source.test.ts`, `proposal-source-i18n.test.ts`. Mutation-checked: flipping the bias sign fails 7 tests;
  dropping the restricted guard fails the absent test.
- Browser drive `tools/supply-forecast-proposals-drive.mjs` (stubbed routes, LTR + RTL): 52/52. The demand-planning
  pages run in the app's language (`lng: 'en'`) laid out right to left, as 1049's; their Arabic words are proven by the
  locale test. The supply room renders in Arabic with `?lang=ar`.
- `npm run typecheck`, `npm run lint` clean; `npm test` all green.

Noticed, not changed (pre-existing): the list's **Value** column writes a negative uplift as "+-12.5 %"
(`changes.percent` is `+{{value}} %`), seen with a promotion proposal whose factor is under 1.

**Review fixes** (code review of spec4791, commit af5325a4): a speed class the chain did not measure now reads "Not measured"
in its bias as well as its error, never "Nothing sold". The "+-12.5 %" noted above is fixed: the uplift's sign is written in
code and the `+` left `changes.percent` in both locales. A promotion's `number · name` (and each past one's) on the change
request's page is one value isolated once (`formatPair` in one `Ltr`). Tests first: `supply-forecast-section.test.ts` and a new
static render of the change request page, `change-page.test.ts`. A failed read of the accuracy view (BackOffice's additive
`forecast.readFailed`, `DpForecastAccuracyView.ReadFailed`) now says "Forecast accuracy could not be read this time"
(`supply.forecast.readFailed`), never "not available yet", and draws no table; an older server without the flag still reads
"not available yet" (`supply-forecast.test.ts`, `supply-forecast-section.test.ts`, drive step 2b). Drive
`tools/supply-forecast-proposals-drive.mjs` 56/56; `npm test` 1224 files / 15080 tests, typecheck and lint clean.
