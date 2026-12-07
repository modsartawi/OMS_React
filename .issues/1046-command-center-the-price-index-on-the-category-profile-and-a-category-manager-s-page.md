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

- [x] With the price index switch off the profile shows today's 'not available' sentence
- [x] Above 100 reads 'the competitor is dearer' in words, not only as a number
- [x] An index under the coverage limit shows the sentence and no number
- [x] The cluster alerts column is absent when the route does not return it
- [x] Links are absent without the grant of the page they open
- [x] Arabic and English, right to left
- [x] No hard-coded text; both locale files carry every label
- [x] The analytics help entry exists in both languages

## Done when

The pages work against a local SIS.Api with the switches on, and the boxes are ticked.

## Comments

**Built on branch t1046 (oms-react) and t1046help (BackOffice help); not merged into spec4773.** Status stays `open`: the
live walk against a local SIS.Api with `CommandCenter:Home` and `CommandCenter:PriceIndex` on was **not done** in this
session (no SIS.Api was run). Everything else in Done-when holds: the boxes below are proven by vitest component tests
(static render with the answers seeded, the shipped server's JSON shape), typecheck and lint.

What was built:
- Category profile: section `price-index` (`PriceIndexSection.tsx`), drawn only when the server sends `priceIndex`; one
  row per competitor with **Shelf index**, **Paid index** (with *The competitor is dearer* / *cheaper* / *Level with us*,
  judged on the value as shown, one decimal), **Shelf index, 7 days**, **Paid index, 7 days**, **Change against last
  week** (`paidWeek - paidLastWeek`, *Not known* unless both are known), **Products in the index**, **Coverage**. Too few
  / not matched: the server's sentence and no figure. Not available: the server's sentence, no table. **Open the price
  command center** (`?tab=index`) only with `canOpenPriceRoom`.
- **My categories** (`/analytics/command-center/my-categories`, menu leaf after Command center, same predicate):
  picker (me / each manager with their count / *No category manager*), per category its competitors (paid index with
  words, change, coverage), **Open price alerts** and, only when `clusterAlertsShown`, **Cluster alerts** (open, overdue).
  A bare 404 = switched off (the supply room's O8 rule). Unknown counts say *Not available*, never 0.
- Price command center: the Alerts tab now opens with the filter a link names (`scope`, `state`, `category`), so the
  count's link `?tab=alerts&scope=all&state=open&category=<A-level>` lands on that category's open alerts (`alertFilterOf`).
- `ClusterAlerts:03/06/02` added to `SCREEN_KEYS` with the exact lines spec4756 adds (so that merge is clean); the
  cluster-alerts link needs `ClusterAlerts:03`.
- Help (BackOffice t1046help): new article `17-my-categories.md` (en, ar) and a 5 December line in `99-whats-new.md`.

Owner-vetoable defaults:
- The tone words read the day's **paid** index (what the customer pays); shelf is shown beside it without words.
- The cluster-alerts count links to the cluster alerts list as a whole (mine on one's own page, `all=1` on another
  manager's): spec 4756's list has no category filter, so it is not narrowed to the category.

Server contract notes (BO spec4773 @ 876755fd2 / f92df0ebc):
- On spec4773 nothing registers `ICommandCenterClusterAlertCounts`, so `clusterAlertsShown` is always false until the
  spec4756 merge adds the adapter: the cluster column cannot appear on a live walk before that.
- With `clusterAlertsShown` true a category can still lack `clusterAlerts` (the source returned null): the page says
  *Not available* for it.
- `items` is a number (C# `decimal`, never null); every index and coverage is a share.

