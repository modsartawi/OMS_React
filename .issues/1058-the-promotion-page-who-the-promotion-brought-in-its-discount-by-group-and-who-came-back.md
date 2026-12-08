---
status: proving
spec: E:\Projects\BackOffice\.issues\4952-the-shopper-reading-every-member-gets-a-nightly-behaviour-record-and-a-group-and-a-promoti-spec.md
blocked-by: BackOffice 4956, 4957
---

# 1058: The promotion page: who the promotion brought in, its discount by group, and who came back

Spec: BackOffice 4952, "The shopper reading".

## What to build

On the promotion results page, a section 'Buyers': member buyers and buyers with no member; the four classes as counts and shares; the discount and sales by frequency group and by promotion group; and 'came back at the regular price' with its state in words (measured, too early, no regular-price period). Each group's definition is shown from the server's text. A line says that the reading cannot tell whether the sale needed the promotion.

## Proof

- [x] The section is absent when the read does not return it
- [x] 'Fewer than 20' is shown as words, never as a number
- [x] Too early and no regular-price period are words, not zeros
- [x] No colour carries meaning alone
- [x] Arabic and English, right to left
- [x] No hard-coded text; both locale files carry every label

## Done when

The pages work against a local SIS.Api with the switches on, and the boxes are ticked.

## Comments

Built 2026-12-08 on branch spec4952 (on 1059, 12e5b40d), against BO spec4952 at 993e00f0f (4956, 4957).

- Section "Buyers" on the promotion page (`PromotionBuyersSection.tsx`), under the people's verdict, drawn only when the
  read carries `buyers` (the server's `Analytics:Shoppers` = X). A section that is not `read` says why in words
  (not built, no sale, not a bonus buy, out of reach, unavailable) and shows no figure.
- Read: the caution (server term `not_needed`, the page's own sentence when absent), the window, the short-history
  warning, member buyers and the invoices with no loyalty number with their money, the four classes as counts and shares,
  sales and discount by frequency group and by promotion group (1059's `GroupTable`, ending in the buyers total), per
  item who came back at the regular price (count, share, by class, window) or its state in words, and every server
  definition under "What the words mean".
- Wire types in `src/core/models/shoppers.ts` (`PromotionBuyers`, `PromotionBuyerPart`, `PromotionCameBack`, ...);
  `PromotionReading.buyers`. Fixture `promotionBuyersFixture()` in `src/core/shoppers/__fixtures__/shoppers.ts`.
- `/code-review` (medium): one important finding and four nits, all fixed: a class's came-back share now says it is of
  that class's own buyers; a window of 0 days (unreadable on the server) gives sentences with no number; the window line
  needs both days; a missing came-back part reads "not available" rather than "not built"; the class table has depth.
- Proofs: `src/features/analytics/promotion-performance/buyers.test.ts`, `i18n-keys.test.ts`.

## Open points

- Live walk owed: the page against a local SIS.Api with `Analytics:Shoppers` = X and a built night (status `proving`).
- The class share ("Share of the buyers") is the one figure the page works out: class buyers / member buyers, only when
  both counts are shown. The server sends no share for the classes; if it should own that figure, a BackOffice
  follow-up adds `share` to `PromotionBuyerPart.ByClass` and the page reads it instead.
- The read covers the whole promotion's buyers, classes and groups; the per-item parts also carry their own classes and
  groups, which the page does not draw (only each item's buyers and came-back). Item names are not on the wire, so items
  show by number.
- Arabic words (section, states, came-back sentences) need a native review. "Class" is الفئة as the server's own Arabic
  says; "group" stays المجموعة as in 1059.
- Money is to the riyal, as on the Shoppers page; the server keeps three decimals.
