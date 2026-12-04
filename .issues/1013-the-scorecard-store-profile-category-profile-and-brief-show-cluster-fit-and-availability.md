---
status: open
spec: BackOffice 4672
blocked-by: BO 4680
---

# 1013 — The scorecard, store profile, category profile and brief show cluster fit and availability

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

- [ ] the scorecard's cluster block renders with no colour and the card's flag is unchanged · vitest
- [ ] a `not-available` status shows the sentence and the last good date, no figures · vitest
- [ ] the category profile lists a broken step once and shows availability with its five causes · vitest
- [ ] a pharma line shows the walk-in-only mark · vitest
- [ ] with no cluster-fit night (`clusterFit: null`) every page renders as before · vitest
- [ ] Help updated (or why not): BO 4680 extended the command-center help section; check it names the screens as the
      locales spell them, both languages

## Boundaries

Front end only. No new route, no new grant. Payload shapes are BO 4680's; any change is raised there first.

## Done when

The tests are green, and on dev (switch `CommandCenter:ClusterFit` on, one night run) a pharmacy's scorecard, its
profile and a category profile show the sections in both languages.

## Blocked by

BackOffice 4680
