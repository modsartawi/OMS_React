---
status: open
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

- [ ] home: the request is `CommandCenter/Home?language=`; the brief draws its open and folded sections by `open`,
      a line's link and question, a not-available section's summary and last good night, and the status line names each
      run with a red dot for a failed one · vitest
- [ ] map: the region table and the points read `regions[].filters` and `pharmacies[]`, a pharmacy with no coordinates is
      counted under the map, Bahrain shades its own shape · vitest
- [ ] scorecard: the request is `CommandCenter/Scorecard/{store}`; the six measures are labelled and formatted from raw
      values, `new` and not-scored measures say so, and a pharmacy not scored that night says that · vitest
- [ ] store profile: the request is `CommandCenter/StoreProfile/{store}?period=`; sections draw from `columns`/`rows` by
      unit in the page language, a `notAvailable` section shows its note, the category mix links to the category
      profile, and Export asks the same path and period · vitest
- [ ] category profile: the request is `CommandCenter/Category?level=&category=&classB=&region=&store=&period=`; the
      typed sections draw in the server's order, the not-available list shows its reasons, a pharmacy opens its store
      profile, and Export asks the same query · vitest
- [ ] 1013's cluster-fit cases stay green on the real range-section and brief shapes · vitest
- [ ] Help updated (or why not)

## Boundaries

Front end only. No server change: a server shape that is wrong or insufficient is a BackOffice follow-up.

## Done when

The tests are green, and on dev the home, a pharmacy's scorecard, its profile and a category profile open in both
languages against the real SIS.Api.

## Blocked by

—
