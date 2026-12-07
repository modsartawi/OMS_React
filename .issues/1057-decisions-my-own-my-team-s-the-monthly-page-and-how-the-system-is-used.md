---
status: proving
spec: E:\Projects\BackOffice\.issues\4922-the-business-s-decisions-recorded-and-used-protected-list-reasons-history-beside-a-proposal-spec.md
blocked-by: BackOffice 4932, 4933, 4934
---

# 1057: Decisions: my own, my team's, the monthly page, and how the system is used

Spec: BackOffice 4922, "The business's decisions, recorded and used".

## What to build

A page 'Decisions'. 'Mine': the reader's decisions over every kind, each with its reason, the figures at that moment, proposed against applied, and the result. 'Team', with its grant: the same with names and the filters; no table of totals per person and no sorting by person. 'Month', with its grant: counts by kind and category with no names, and the measured result against the expected, with what could not be measured shown apart. 'Usage', with the team grant: uses by role and page, the unused pages and tools, and the period it covers.

## Proof

- [x] A tab is absent without its grant (`decisions.test.ts` `visibleTabs`, `page.test.ts`; mutation-checked; Mine `BusinessDecisions:01`, Team and Usage `:06`, Month `:05`, all three added to `SCREEN_KEYS`; the page and menu leaf open with any one)
- [x] The team tab offers no sort by person (no sort control at all, rows newest first as the server sends them, no total per person; `readingQuery` never sends a sort; `page.test.ts` asserts no `aria-sort`/sort in the markup)
- [x] The month tab shows no name anywhere (draws only the fields it names; a name smuggled onto a counts row is not drawn, `page.test.ts`, mutation-checked)
- [x] Not-measurable results are shown apart from measured ones ("Measured results" with expected beside measured, never subtracted; "Results that could not be measured" by reason; `resultSplit` in `decisions.test.ts`)
- [x] The usage tab states its period and the 180-day limit (the period, the assistant's part with its `limitDays`, and a line when it is shorter; by role only)
- [x] Arabic and English, right to left (the page root carries `dir`; `page.test.ts` renders Arabic with `dir="rtl"`)
- [x] No hard-coded text; both locale files carry every label (`decisions.json` en/ar mirrored; `i18n-keys.test.ts` checks every built key and that no Arabic leaf is an English copy)
- [x] Help updated: BackOffice branch `w1057-help`, new article `18-decisions.md` + `99-whats-new.md` (en, ar), `HelpEndpointTests` contents list
- [ ] Live walk against a local SIS.Api with `BusinessDecisions:Enabled` = X and a PriceWatch connection (not possible on the build box)

## Done when

The pages work against a local SIS.Api with the switches on, and the boxes are ticked.
