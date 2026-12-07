---
status: proving
spec: E:\Projects\BackOffice\.issues\4922-the-business-s-decisions-recorded-and-used-protected-list-reasons-history-beside-a-proposal-spec.md
blocked-by: BackOffice 4931
---

# 1056: The promotion page: a person's verdict, keep, drop or review

Spec: BackOffice 4922, "The business's decisions, recorded and used".

## What to build

On the promotion results page: the latest verdict with who gave it and when, the earlier ones on demand, and a control to give one (keep, drop, review) with a reason and a note. The page says that a verdict is a record and changes no promotion.

## Proof

- [x] The control is absent without the grant (`people-verdict.test.ts`, mutation-checked; grant `BusinessDecisions:02` in `SCREEN_KEYS`)
- [x] 'Other' cannot be saved without a note (`verdicts.test.ts` `verdictProblem`; Save disabled in `people-verdict.test.ts`)
- [x] A new verdict replaces the one shown and the earlier one stays in the list (`verdicts.test.ts` `withGiven`; the save writes it into the cached read and list)
- [x] The section is absent when the read returns no verdict part (for a viewer, and for the grant while the reason route is absent, i.e. the server switched off; a grant holder on a promotion nobody judged sees the control with "No verdict given yet." so the first verdict can be given)
- [x] Arabic and English, right to left (`people-verdict.test.ts`)
- [x] No hard-coded text; both locale files carry every label (`people.*` in `promotion-performance.json`, en/ar mirrored)
- [x] Help updated: BackOffice branch `w1056-help`, `13-promotion-performance.md` `#people-verdict` + `99-whats-new.md` (en, ar)
- [ ] Live walk against a local SIS.Api with `BusinessDecisions:Enabled` and `BusinessDecisions:PromotionVerdict` = X (not possible on the build box)

## Done when

The pages work against a local SIS.Api with the switches on, and the boxes are ticked.
