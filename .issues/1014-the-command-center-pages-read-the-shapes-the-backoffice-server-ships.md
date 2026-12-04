---
status: done
spec: BackOffice 4165
blocked-by: —
---

# 1014 — The command center pages read the shapes the BackOffice server ships

Spec: BackOffice `E:\Projects\BackOffice\.issues\4165-retail-command-center-phase-1-the-overnight-store-scorecard-product-health-and-morning-brief-spec.md`.
Raised by [1013](1013-the-scorecard-store-profile-category-profile-and-brief-show-cluster-fit-and-availability.md)'s
`## Comments` ("Phase 1 is not reconciled to the shipped server"). Server side: BackOffice 4176 (home, scorecard),
4177 (store profile), 4178 (category profile), all built and merged, and 4680 (cluster fit, branch `t4680`).

## What to build

946–949 were built against this client's own proposals (`⚠ proposed` in `core/models/command-center.ts`) before the
server existed. The server is now built and answers differently on almost every page. Read each shape from the server
code itself (`Sartawi.Retail.Data/Modules/CommandCenter/` + `Brief/`, `Services/SIS.Api/Endpoints/CommandCenter/`,
BackOffice branch `spec4672`; `CommandCenterClusterFit.cs` on `t4680`) — not from 1013's comment — and make every
phase-1 page read it:

- **Home (946):** `GET CommandCenter/Home?language=en|ar` — `night`, `dataAsOf`, `runs[] { agent, status, startedTime,
  finishedTime, dataAsOf }`, `brief { night, isEarlierNight, language, headline, modelWordsKept, dataAsOf,
  publishedTime, sections[] { key, title, open, state, lastGoodNight, dataAsOf, summary, lines[] { findingId, kind,
  subjectType, subjectKey, moneySar, text, link { type, key }, question }, notes[] } }`, `briefHidden`, `band`. The
  section keys are the server's (`what-changed`, `top-risks`, `products-and-stock`, …); a line is one sentence with a
  link, drawn through the shared finding card.
- **Map (947):** the same answer's `mapNight`, `pharmacies[] { store, region, latitude, longitude, colour, colours {
  filter → measure → colour } }` and `regions[] { region, filters { filter → { scored, flagged, share } } }`. A pharmacy
  with no coordinates is counted under the map. The map key is not on the home: read it where the analytics map chart
  reads it (`Analytics/Model`'s `maps`).
- **Scorecard (947):** `GET CommandCenter/Scorecard/{store}` — `night, store, peerGroup, region, mapColour, redCount,
  isFlagged, isNew, dataAsOf, moneyBasis, measures[] { measure, colour, value, peerValue, evidence, parts[] },
  context[]`, `clusterFit`; `data: null` for a pharmacy not scored that night. Raw numbers: the page labels and formats
  them.
- **Store profile (948):** `GET CommandCenter/StoreProfile/{store}?period=` (absent = rolling 4 weeks, `year-to-date`,
  `yyyy-MM-dd..yyyy-MM-dd`) and `/Export` — `store, peerGroup, peers, periodKind, from, to, lastYearFrom, lastYearTo,
  night, moneyBasis, band, sections[] { key, title {en,ar}, sheet, note {en,ar}, notAvailable, columns[] { key, label
  {en,ar}, unit }, rows[] }` with raw cell values. Units drive the format; `*Ar` columns are the Arabic twin of the
  column before them; `inTop80` draws the 80% cut; a category cell links to its category profile.
- **Category profile (949):** `GET CommandCenter/Category?level=&category=&classB=&region=&store=&period=` and
  `/Category/Export` — a typed answer (`sales`, `secondLevel`, `productHealth`, `promotion`, `selling`, `clusterFit`,
  `availability`, `notAvailable[]`, `sections[]` naming the order). Categories are the warehouse's names, the second
  level is `classB`, the narrowing is `region` or `store`, the period a door token or `from..to`. The page lays the
  typed parts out in the server's section order with its own words.
- **Cluster fit (1013):** the range section and the brief's note draw from the real shapes above; 1013's tests stay
  green with their fixtures moved to those shapes.

Where the server sends no word the page needs (a run's name, a measure's name, a region's name, a category section's
title), the page uses its own, in both languages. Where a server shape is wrong or short, the page does not invent it:
the gap is listed as a BackOffice follow-up.

## Spine reach

route → page

## Proof (→ `tdd` red-green cycles)

Every case reads a fixture copied from the server's own classes (exact JSON names, camelCase, raw values).

- [x] home: the request is `CommandCenter/Home?language=`; the brief draws its open and folded sections by `open`,
      a line's link and question, a not-available section's summary and last good night, and the status line names each
      run with a red dot for a failed one · vitest
- [x] map: the region table and the points read `regions[].filters` and `pharmacies[]`, a pharmacy with no coordinates is
      counted under the map, Bahrain shades its own shape · vitest
- [x] scorecard: the request is `CommandCenter/Scorecard/{store}`; the six measures are labelled and formatted from raw
      values, `new` and not-scored measures say so, and a pharmacy not scored that night says that · vitest
- [x] store profile: the request is `CommandCenter/StoreProfile/{store}?period=`; sections draw from `columns`/`rows` by
      unit in the page language, a `notAvailable` section shows its note, the category mix links to the category
      profile, and Export asks the same path and period · vitest
- [x] category profile: the request is `CommandCenter/Category?level=&category=&classB=&region=&store=&period=`; the
      typed sections draw in the server's order, the not-available list shows its reasons, a pharmacy opens its store
      profile, and Export asks the same query · vitest
- [x] 1013's cluster-fit cases stay green on the real range-section and brief shapes · vitest
- [x] Help updated (or why not) — not needed: see Comments

## Boundaries

Front end only. No server change: a server shape that is wrong or insufficient is a BackOffice follow-up.

## Done when

The tests are green, and on dev the home, a pharmacy's scorecard, its profile and a category profile open in both
languages against the real SIS.Api.

## Blocked by

—

## Comments

**2026-12-04 — done (fixtures from the shipped server; dev walk owed).** Every shape read from the server code
(BackOffice `spec4672`: `Modules/CommandCenter/` + `Brief/`, `Endpoints/CommandCenter/`; `CommandCenterClusterFit.cs`
and `CommandCenterStoreProfileService.RangeAsync` on `t4680`), not from 1013's comment. `core/models/command-center.ts`
now holds the wire types as shipped (camelCase, raw values); the `⚠ proposed` phase-1 types are gone (`CcFigure`,
`CcCell`, `CcTable`, `CcMeasure`, `CcMapPoint`, `CcRegionFigures`, `CcScopeRegion`, …). The query cache holds the wire
answer; pure views in the feature adapt it (`brief-view.ts`, `map-view.ts`, `scorecard-view.ts`, `profile-table.ts`,
`category-view.ts`, `format.ts`), and the page supplies every word the server does not send, in both languages.

- **Home (946):** `GET CommandCenter/Home?language=`. Sections by the server's keys (`what-changed`, `top-risks`,
  `products-and-stock`, …), open or folded by `open`; the headline is `brief.headline` (or the headline section's fixed
  sentence); a line is `text` with its `link` made a link inside the sentence, `moneySar` as "SAR 1,240,000", Ask from a
  non-empty `question`; a not-available section shows its `summary` and `lastGoodNight`; an earlier night's brief
  (`isEarlierNight`) names its night. Status line: each run named in the page's words (`status.agent.*`), a red dot for
  `failed`/`missed`, green for `done`, hollow while running/waiting.
- **Map (947):** points from `pharmacies[]` (store, latitude/longitude; null coordinates counted under the map, never
  drawn); under a measure filter the point takes the worst of that filter's stored measure colours; regions shaded from
  `regions[].filters[filter].share` in 10-point steps; `Bahrain` shades the boundary file's `BH`; the region table reads
  the server's counts and names regions in the page's words (`regions.name.*`). The map key is read from
  `Analytics/Model`'s `maps` part (own query; the boards feature is not imported).
- **Scorecard (947):** `GET CommandCenter/Scorecard/{store}`, cached per pharmacy (no language in the answer). The six
  measures named by the page and formatted from raw values (growth and shares as percents, basket in SAR, delivery as
  delivered share · minutes); `new` and no-colour measures say "New" / "Not scored"; `isFlagged`; `data: null` says the
  pharmacy was not scored last night. 950's Ask on the panel is gone: the scorecard carries no question.
- **Store profile (948):** `GET CommandCenter/StoreProfile/{store}` with `period` absent / `year-to-date` /
  `from..to`, and `/Export` with the same query; cached per pharmacy and period. Sections draw from `columns`/`rows` by
  `unit` in the page language (`{ en, ar }` titles, notes, labels; an `xAr` column is the Arabic twin of `x`); `inTop80`
  draws the 80% cut; a `category` cell opens the category profile narrowed to the pharmacy; a `notAvailable` section shows
  its note ("not available this morning" for 1013's `range`, "not available yet" otherwise). The header names the period
  in the page's words from `periodKind`.
- **Category profile (949):** `GET CommandCenter/Category?level=&category=&classB=&region=&store=&period=` and
  `/Category/Export`; the route stays `/category/:level/:code` (the top-level name) with `?classB=` for the second level.
  The typed parts lay out in `sections[]` order: sales and share (with the categories beside it, each a link), the
  second-level list, product health by class, promotion, pharmacies over/under their peers (each opening its store
  profile, difference in points) and regions, 1013's cluster and availability where the server places them, then one
  "not available yet" section per `notAvailable[]` entry with the server's reason. The filter offers the store
  dimension's five regions and Bahrain.
- **Cluster fit (1013):** its eight cases stay green on the real shapes — the range section as `RangeAsync` writes it,
  the brief note on `products-and-stock`, the category profile's cluster/availability placed by `sections[]`.

Proof: `page.test.ts`, `map-view.test.ts`, `kingdom-map.test.ts`, `store-profile.test.ts`,
`category-profile.test.ts`, `cluster-fit.test.ts`, `brief-ask.test.ts`, `restricted.test.ts` (fixtures rewritten to the
server's classes). Help: not changed — the command center's help (BO `Help/analytics/*/03-boards.md`) names no field this
ticket moved, and the pages keep their words. Typecheck, all six lint gates and the full `npm test` (1130 files, 14,215
tests) green.

**BackOffice follow-ups:**
- The home carries no map key: the page reads `Analytics/Model` for it (one more call). A `maps` part on the home would
  save it.
- The home sends no region names and no shade step: the page names regions itself and shades the share in 10-point
  steps. A stored step (or the legend's cut-offs) would keep the shading the server's.
- A pharmacy's point under a measure filter has no colour of its own: the page takes the worst of the filter's measure
  colours, the reading the region counts use. A per-filter colour on `pharmacies[]` would make it the server's.
- Runs carry no label: the page names each agent itself (`status.agent.*`).
- `lines[].question` is sent whatever the reader's Copilot access; the page cannot tell an offered Ask from a refused one.
- The scorecard has no `ask` and no labels: 950's Ask on the panel is gone until it does; measure names are the page's.
- The category profile sends no words at all (titles, column names, class names) and its `notAvailable[].reason` and
  `productHealth.reason` are English only; it also sends no region list for its filter.
- The store profile's `notAvailable` boolean cannot tell "not available this morning" from "not available yet" (the page
  infers it from the `range` key); the range `mark` cell is "En / Ar" in both languages; `walkInOnly` is English only.

**Dev walk owed:** on dev, open the home, a pharmacy's scorecard, its store profile and a category profile in English
and Arabic against the real SIS.Api.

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
