---
status: open
spec: E:\Projects\BackOffice\.issues\4773-the-price-index-in-the-command-center-on-the-category-profile-with-its-coverage-by-product-spec.md
blocked-by: BackOffice 4774, 4776
---

# 1046: Command center: the price index on the category profile, and a category manager's page

Spec: BackOffice 4773, "The price index in the command center: on the category profile with its coverage, by product grade, and one page per category manager".

## What to build

The category profile's price section shows one row per competitor: shelf index, paid index, the change against last week, the products in the index and the coverage, with 'too few products to read' under the limit and a link to the price command center for a reader who holds its grant. A new page 'My categories' lists a category manager's categories with index, coverage, open price alerts and open and overdue cluster alerts, each count linking to its list. A holder of the view grant can choose another manager.

## Proof

- [ ] With the price index switch off the profile shows today's 'not available' sentence
- [ ] Above 100 reads 'the competitor is dearer' in words, not only as a number
- [ ] An index under the coverage limit shows the sentence and no number
- [ ] The cluster alerts column is absent when the route does not return it
- [ ] Links are absent without the grant of the page they open
- [ ] Arabic and English, right to left
- [ ] No hard-coded text; both locale files carry every label
- [ ] The analytics help entry exists in both languages

## Done when

The pages work against a local SIS.Api with the switches on, and the boxes are ticked.
