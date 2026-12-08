---
status: proving
spec: E:\Projects\BackOffice\.issues\4952-the-shopper-reading-every-member-gets-a-nightly-behaviour-record-and-a-group-and-a-promoti-spec.md
blocked-by: BackOffice 4953, 4954, 4955, 4958
---

# 1059: Shoppers: the chain's reading, and the category profile's card

Spec: BackOffice 4952, "The shopper reading".

## What to build

A page 'Shoppers' in analytics: coverage by category, members, sales and discount by months active, by frequency group, by promotion group and by both, and the sensitivity bands. The command center's category profile shows a card with the category's mix beside the chain's. Definitions come from the server.

## Proof

- [x] The page's totals are shown so that the groups can be seen to add up
- [x] The card is absent when the route does not return it
- [x] 'Fewer than 20' is shown as words
- [x] Arabic and English, right to left
- [x] No hard-coded text; both locale files carry every label

## Done when

The pages work against a local SIS.Api with the switches on, and the boxes are ticked.

## Comments

Built 2026-12-08 on branch spec4952 (cut from origin/main ab0bf198), against BO spec4952 at 4c58be7ef (4953, 4954, 4955, 4958).

- Page `/analytics/shoppers` (`src/features/analytics/shoppers/`): the chain's members, by frequency group, by promotion
  group, by both (a cross table whose last row and column are each group's server total), by months active, the
  sensitivity bands by frequency group, coverage by category with its total, and the server's definitions. Hidden behind
  `VITE_SHOPPERS=on` (off by default) and the analytics view grant; a bare 404 says the server switch is off.
- Card "Buyers by group" on the category profile (`ShoppersCard.tsx`), placed only when the profile carries `shoppers`.
- Shared pieces in `src/core/shoppers/` (the fewer-than renderer, group and mix tables, fixtures) for 1058.
- `/code-review` (medium): one Arabic wording fix and five nits, all fixed (money isolated inside its sentence, bands
  from the fixed list, the chain's groups kept in the mix, the window without an as-of date, comments).
- Proofs: `src/features/analytics/shoppers/page.test.ts`, `i18n-keys.test.ts`,
  `src/features/analytics/command-center/shoppers-card.test.ts`, `src/core/shoppers/figures.test.ts`,
  `src/layout/menu-shoppers.test.ts`.

## Open points

- Live walk owed: the pages against a local SIS.Api with `Analytics:Shoppers` = X and a built night (status `proving`).
- Help: the analytics help articles live in BackOffice (served by `GET Help/analytics`); no article names
  `/analytics/shoppers` yet, so its "?" opens the start article. A BackOffice help ticket should add one (en and ar),
  then the capture script refreshes `src/features/help/screens.snapshot.json`.
- The page reads its words in the page language from the `shoppers` namespace; the Arabic (section titles, band names)
  needs a native review, as BO 4954's group names do.
- Band names (much less ... much more) are the page's words: the server sends band codes only, with one definition
  sentence for all five. If the server later sends en/ar band labels, read them instead.
- Arabic "group" is المجموعة on the web (review: الفئة already means *category* in the command center). The server's
  own section title (`CommandCenterCategoryProfileSections.Titles`, used by the workbook sheet) and BO's Arabic
  definitions still say "المشترون حسب الفئة" / فئة التكرار: a BackOffice follow-up should align them.
- The page's money is to the riyal; the server keeps three decimals.
- Rollout: turn `VITE_SHOPPERS=on` in the build only after the server switch is on, or the menu leaf opens a page that
  says the reading is switched off.
