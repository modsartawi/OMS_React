---
status: proving
spec: E:\Projects\BackOffice\.issues\4922-the-business-s-decisions-recorded-and-used-protected-list-reasons-history-beside-a-proposal-spec.md
blocked-by: BackOffice 4924, 4930
---

# 1055: The protected list: entries by product, brand and sub-category, what is due for review, and the offers

Spec: BackOffice 4922, "The business's decisions, recorded and used".

## What to build

A page 'Protected' in the price command center. The entries with scope, reason, note, review date, who and when; add (product, brand or sub-category), renew, change, end. A 'to review' tab with entries past their date. The share of each category's sales that is protected. An 'Offers' tab: each offer with its scope, reason and the decisions it rests on, and confirm, change or decline.

## Proof

- [x] A review date beyond the limit is refused in words (`protected.test.ts` `reviewDateProblem`: Protect / Renew stay disabled and the form says "The review date is beyond the limit"; a server PWT-00082 is said in words too, `refusalOf`)
- [x] A manager cannot pick a brand that holds another manager's products (the server refuses it, PWT-00083; the tab says it in words in both languages, `refusalOf('PWT-00083', 'BRAND')` = "This brand or sub-category holds products of another category manager: only the pricing lead may do this." The web cannot know ownership before sending: the wire has no per-product owner)
- [x] An entry past its date stays listed as in force (`entryStanding` + `protected-tab.test.ts`: "In force, due for review", never "Ended")
- [x] A confirmed offer appears in the list at once (`withEntry`: the confirm reads the new entry by id and writes it into the cached In force / All lists before the re-read)
- [x] A declined offer leaves the list (`withoutOffer`, and only OFFERED rows are drawn)
- [x] Arabic and English, right to left (`protected-tab.test.ts` Arabic render: no English sentence, no raw key)
- [x] No hard-coded text; both locale files carry every label (`protectedList.*` + `tabs.protected` in `price-command-center.json`, en/ar mirrored, `i18n-keys.test.ts`)
- [x] Help updated: BackOffice branch `w1055-help`, `12-price-command-center.md` `#protected` / `#protect` / `#protected-offers` + `99-whats-new.md` (en, ar)
- [ ] Live walk against a local SIS.Api with `PriceWatch:Decisions:Protected` and `PriceWatch:Decisions:Offers` = X (not possible on the build box)

## Done when

The pages work against a local SIS.Api with the switches on, and the boxes are ticked.
