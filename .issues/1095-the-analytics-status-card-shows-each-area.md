---
status: open
spec: BackOffice 5142
blocked-by: BackOffice 5180
---

# 1095 — The analytics status card shows each area: fresh, late, releasing or failed

Spec: BackOffice 5142 (D6), *The analytics release rebuilds only what changed, each area runs on its own schedule and
lock, and Cube runs in a container of its own*. BackOffice ticket 5180 copies the container's `areas` and `waiting`
into `GET Analytics/Health`. This ticket shows them on the card.

## Why

Since 5142 every analytics area has its own schedule and its own failures. Today the card says one thing about all
the marts ("behind", "fresh"), so a curator who sees "behind" cannot tell whether a board is stale or which board it is.
They also cannot see that a changed mart failed three times and still shows its old figures.

## What to build

In `src/features/analytics/boards/AnalyticsStatus.tsx` and `health.ts`, with the type in `src/core/models/analytics.ts`:

- **Parse** `areas` and `waiting` in `health.ts`, defensively as today:
  - unknown states are blank, and an unknown area name is dropped;
  - an answer without `areas` (an older image or SIS.Api) leaves the card exactly as it is now.
- **An area list under the headline**, one line per area, in the order the answer gives. Each line has:
  - the area's name in words, from `boards.json`, `status.areas.<name>` in en and ar. The nine areas of BackOffice
    `Analytics/image/areas.yml` are `core`, `sales`, `orders`, `promotions`, `loyalty`, `insurance`, `price`, `stock`
    and `shopper`. An area with no words shows its key;
  - a `StatusBadge` for its state:
    - `fresh`: ok;
    - `releasing`: in motion ("updating", and the old figures keep serving);
    - `stale`: warn, with "late: nightly" or "late: refresh";
    - `failed`: bad;
  - the last good nightly and refresh as stored times (`storedTime`, Riyadh as stored, never converted;
    no-utc-time).
- **A failed or pending area opens to its pending models**:
  - the model's name, why it is pending (new / changed / built on a change / first install, in words), and
    "failed after N attempts" when attempts ≥ 3;
  - when the list was cut, "and N more".

  There is no error text, because SIS.Api does not pass it on. There is also no button: a model is run again by hand
  by infra (RUNS.md), not from this card.
- **Waiting cubes**: "Being added: <view names>" when `waiting` is not empty. A new board's view appears only when its
  model is built.
- **The headline is unchanged** (`headlineKey`), and the area list explains it.
- **Fit**: the card sits on Home and on All my items. It must stay readable at 1024 px wide. When more than 9 areas
  arrive, the list scrolls inside a capped box. It has no sideways scroll, and names are cut with an ellipsis and a
  tooltip.

## Proof

- [ ] `health.test.ts`:
  - three areas parse field by field;
  - an unknown state is blank and an unknown name is dropped;
  - no `areas` gives an empty list and today's card;
  - `pendingCount` > rows gives "and N more".
- [ ] A component test renders a body with every state (`fresh`, `releasing`, `stale` with both lates, and `failed`
  with a model at 3 attempts) and a waiting cube. It asserts each badge, the words in en and ar, and no error text.
- [ ] Arabic: the card in `ar` keeps times and counts in an LTR island (`Ltr`, `formatCount`), and the area names come
  from the locale.
- [ ] Help updated (or why not): BackOffice `Services/SIS.Api/Help/analytics/{en,ar}/00-start.md` §"Is the data fresh?
  The status card" describes the area lines, the four states and the waiting cubes. It quotes the card's words
  exactly as `boards.json` spells them, in both languages, with a new picture (`images/analytics-status.{en,ar}.png`)
  and a dated line in `99-whats-new.md`. It names no ticket, API, server or setting (spec 4182, ADR 0143).
- [ ] Typecheck, test, lint and build are clean, and the card has been walked live against the 5142 image once.

## Boundaries

- Curators only, as today: the home renders the card only when `canCurate`, and the door answers `ANALYTICS-402` to
  anyone else.
- Read only, with no retry or rebuild action. Analytics never feeds an action (BackOffice ADR 0160).

## Done when

A curator sees each area's state, its late or failed reason, and the waiting cubes on the card, in English and Arabic,
and the help says the same.
