---
status: done
spec: BackOffice 4672
blocked-by: BO 4680
---

# 1016 — The scorecard, store profile, category profile and brief show cluster fit and availability

Spec: BackOffice `E:\Projects\BackOffice\.issues\4672-the-matrix-in-the-command-center-a-nightly-copy-of-clusters-grades-and-item-lists-a-daily-st-spec.md`
(user stories 1–22, 27, 34). Server side: BackOffice 4680
(`E:\Projects\BackOffice\.issues\4680-a-night-stores-the-cluster-fit-findings-and-the-scorecard-and-category-profile-read-them.md`),
whose `## Comments` hold the payload shapes. It extends the command center pages of 946–949; nothing there changes
while the server sends no cluster-fit night.

## What to build

- **Scorecard panel** (947's panel): when the card carries `clusterFit`, a context block under the six measures — the
  counts of the pharmacy's categories that fit, sit above (under-clustered) and sit below (over-clustered) their
  cluster, too few days apart, and the worth of moving up. **No colour, no flag**: the block uses neutral styling
  whatever the server sends, and never touches the card's flag. Its 20 largest lines as a short list, money first.
- **Store profile** (948): the server's `range` section renders through the shared `ProfileSection` (cluster in every
  category with the fit mark, ranged lines, ranged lines with no stock, stock in range / deeper than the cluster / not
  ranged — the last two apart). Nothing new beyond the column units.
- **Category profile** (949): a **cluster** section (counts, the categories' marks, broken steps listed once per
  category and step, the 50 largest lines) and an **availability** section (the share of ranged lines available with
  the five causes, for the category, the chain and the region in view). "Availability" leaves the "not available
  yet" list when the server sends it.
- **Brief** (946): nothing to build — the line arrives as one more sentence in the products-and-stock notes; pin it
  with a test.
- **Not available this morning:** a status `not-available` shows the server's sentence and its last good date in place
  of the figures, in every section above.
- Pharma rows carry the server's "walk-in sales only" mark wherever a line or category shows.
- Every money figure "incl. VAT"; each section shows its data-as-of day.
- A restricted reader sees the server's sentence where chain-wide figures are withheld.
- English and Arabic, as the home. Arabic terms as the server and help use them (عنقود الفرع, درجة الصنف,
  ملاءمة العنقود).

## Spine reach

route → page

## Proof (→ `tdd` red-green cycles)

- [x] the scorecard's cluster block renders with no colour and the card's flag is unchanged · vitest
- [x] a `not-available` status shows the sentence and the last good date, no figures · vitest
- [x] the category profile lists a broken step once and shows availability with its five causes · vitest
- [x] a pharma line shows the walk-in-only mark · vitest
- [x] with no cluster-fit night (`clusterFit: null`) every page renders as before · vitest
- [x] Help updated (or why not): BO 4680 extended the command-center help section; check it names the screens as the
      locales spell them, both languages

## Boundaries

Front end only. No new route, no new grant. Payload shapes are BO 4680's; any change is raised there first.

## Done when

The tests are green, and on dev (switch `CommandCenter:ClusterFit` on, one night run) a pharmacy's scorecard, its
profile and a category profile show the sections in both languages.

## Blocked by

BackOffice 4680

## Comments

**2026-12-04 — done (stubbed; live walk owed).** Built test-first against BO 4680's shapes (branch `t4680`,
`Modules/CommandCenter/CommandCenterClusterFit.cs` — exact JSON names, raw numbers, `{ en, ar }` labels), appended to
`core/models/command-center.ts` under a `// 1016` banner (interface merging widens `CcScorecard`, `CcCategoryProfile`,
`CcSection`, `CcProfileSection`; the one in-place edit adds `'not-available'` to `CcProfileSection.state`).

- **Scorecard panel:** `ClusterFit.tsx` `ScorecardClusterFit`, under the six measures and the context figures — the counts
  (fit / cluster narrower than its sales / deeper / too few days, and the worth of moving up), the pharma categories apart,
  the 20 largest lines money first (amount, category, عنقود الفرع, the server's mark, the walk-in mark), the server's
  information note, "incl. VAT" (stock at cost, as the server's column words say), the data-as-of day. Neutral styling only
  (no tone token, no `data-tone`); `flagged` is untouched.
- **Store profile:** the `range` section renders through the shared `ProfileSection`; its third state `not-available` is
  new (`NotAvailableThisMorning`: the server's sentence, the last good day only when the sentence does not already say it).
- **Category profile:** `CategoryClusterFit` (counts, matrix categories with their counts, broken steps listed once per
  category and step, the 50 largest lines with the pharmacy linking to its store profile) and `CategoryAvailability`
  (share, available of ranged lines, the five causes plus "other" when non-zero, for the category, the chain and the
  region in view). Both stand after the filled sections and before the "not available yet" ones; "availability" leaves
  that list when the server sends the section. A restricted reader sees the server's sentence (`status.message`).
- **Brief:** `CcSection.notes` render under the section's lines (`data-cc-notes`), as the server wrote them.
- **Not available this morning** in every block: the server's sentence and its last good day, no figure. `state: "none"`
  or a `null` block draws nothing: the pages are byte-identical to before.
- **Pharma:** the server's `walkInOnly` is an English-only constant, so the page shows its own word ("Walk-in sales only" /
  "مبيعات الحضور فقط") with the server's sentence on hover.
- Words in `locales/{en,ar}/command-center.json` (`cluster.*`, `availability.*`, `profile.notAvailable|lastGood`), the help's
  terms pinned in `i18n-keys.test.ts`.

Proof: `cluster-fit.test.ts` (8 cases: the five boxes, the restricted reader, the Arabic, the brief note; static render
with seeded caches, fixtures in `__fixtures__/cluster-fit.ts`). The walk-in, broken-step, five-cause, no-colour and
"as before" cases went green on their first run (the components were written in the cycle before), so their red was shown
by mutation: each mutant (mark dropped, dedupe dropped, `none` shown, a tone added, a cause dropped) turned its case red.
Help: BO 4680's `03-boards.md` (en/ar) names Cluster fit / ملاءمة العنقود, Availability / التوفر and Not available this
morning / غير متاح هذا الصباح exactly as the locales spell them; nothing to change here. Typecheck, all six lint gates and
the full `npm test` (1130 files, 14,209 tests) green.

**BackOffice follow-ups:**
- 🚩 **Phase 1 is not reconciled to the shipped server.** BO 4176-4178 were built after 946-949, and their shapes differ
  from this client's proposals: the store profile's sections are `{ key, title {en,ar}, sheet, note, notAvailable,
  columns [{ key, label {en,ar}, unit }], rows [raw values] }` (client: `state`, `tables`, `CcCell` text); the category
  profile is a typed answer (`sales`, `productHealth`, …, `notAvailable[]`) on `GET CommandCenter/Category`; the brief's
  keys are `products-and-stock` (client `products`) with `lastGoodNight`, `notes`, `lines[].text`. 1016 draws the range
  section and the brief note through the client's current shapes, so the dev walk cannot pass until an oms ticket
  reconciles 946-949 (column units included). That ticket is not minted.
  **2026-12-04:** the reconciliation is [1017](1017-the-command-center-pages-read-the-shapes-the-backoffice-server-ships.md)
  (done; 1016's cases green on the shipped shapes).
- `walkInOnly` is an English constant; a `{ en, ar }` label (or a bool) would let the page show the server's own words.
- The range section's `mark` cell is `"Fit / ملائم"` in both languages at once; it should follow `lang` like the titles.
- The store profile's `notAvailable` boolean cannot tell "not available this morning" from "not available yet"; the
  page needs the state (or the last good day) to say which.

**Live walk owed:** on dev, switch `CommandCenter:ClusterFit` on, run one night, open a pharmacy's scorecard, its profile
and a category profile in both languages — after the phase-1 reconciliation above.

**2026-12-04 — review fixes (BackOffice spec 4672 review, branch `t4672-review`).**

- **W1 (bidi):** the category profile's growth note builds each range with `formatRange` and isolates it once
  (`{{range}} against {{previousRange}}`), never two isolated ends.
- **W2 (i18n-zero-literal):** `format.ts` is the feature's one set of figure helpers; "SAR", the percent sign, "pts" and
  "min" come from `command-center` `format.*` through `t()`. The cluster-fit blocks dropped their own `sar` / `percent`, so
  money is isolated once (`Ltr` outside, nothing inside). Views that format figures take the page translator.
- **W3 (the server's new shapes, BO 4672 R3/R4/R5/R9):** `walkInOnly` is a `{ en, ar }` label (null off pharma), shown as
  sent; the store profile is asked with `?language=` (read and export; one cache entry per language) and its range rows
  list every matrix category with the mark in that language; each section's `state` (`available` / `not-available` /
  `not-yet`) and `lastGood` come from the server, so `profile-table` no longer guesses from the `range` key; the cluster
  blocks show the server's sentence when the stock is older than the night (`stock: { asOf, current, message }`); the
  category profile lists the `tooFewDays` places apart (story 8). The three gaps listed above are closed on both sides.
- **W4:** the analytics model's `maps` part has one parser, `@/core/map/maps-access` `readMapsAccess`, used by the map
  chart's `readModel` and the command center's `mapsOf`.
- The live/dev walk above is still owed, now against BackOffice `t4672-review`.
