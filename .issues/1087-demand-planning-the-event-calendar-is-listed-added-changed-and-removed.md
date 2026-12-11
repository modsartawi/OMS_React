---
status: open
spec: BackOffice 5129
blocked-by: BackOffice 5136
---

# 1087 — Demand planning: the event calendar is listed, added, changed and removed

Spec: BackOffice 5129 (D8), *Product health, the nightly stock, the daily sales and the two calendars move to an
operations database*. The SIS.Api doors are BackOffice ticket 5136 (branch `t5136`, merged into `spec5129`). The dates
of Ramadan, the Eids, the national days and White Friday leave the analytics seed for an OMS-HQ table that the demand
planners keep on this page; the event proposals read it three weeks before each event.

## What to build

A page **Event calendar** under **Demand planning**, route `/demand-planning/calendar`, in `src/features/demand-planning/`
(a new `calendar/` folder beside `dead-stock/`, `runs/`, `other-orders/`), registered in `src/app/demand-planning-routes.tsx`
with a menu entry under Demand planning. Shown to a holder of the demand-planning view grant
(`BackOfficeScreen[DemandPlanning, 03]`), as the other demand-planning pages.

- **The list.** Filters **Country** (the `countries` the answer gives, plus "All") and **Year** (default: this year;
  "All" allowed), kept in the address (`?country=&year=`). A table: **Event** (the key), **Name (English)**,
  **Name (Arabic)** (`dir="rtl"`, `<bdi>`), **Country**, **First day**, **Last day**, **Days**. Ordered as the server
  answers (country, first day, key). Empty state: "No events for these filters."
- **Add / change / remove** - only when the answer's `canEdit` is true (otherwise no buttons at all):
  - **Add event** opens a form: **Event key** (LTR; hint "lower-case letters, digits and _, the same key every year,
    e.g. eid_al_fitr"), **Name (English)**, **Name (Arabic)** (RTL input), **Country** (a free 3-letter field with the
    known countries offered), **First day**, **Last day** (date pickers sending `yyyy-MM-dd`). **Save**, **Cancel**.
  - **Change** on a row opens the same form filled in; **Save** sends a PUT.
  - **Remove** on a row asks to confirm ("Remove <name> <first day>..<last day> in <country>?"), then DELETE.
  - After any save the list is read again. A refusal shows its message in the form (or a toast for remove), the form
    stays open with what was typed.
- **Messages by refusal code** (locales, EN/AR, matching the help article word for word):
  - `DP-CAL-ORDER`: "The last day is before the first day." / "اليوم الأخير قبل اليوم الأول."
  - `DP-CAL-OVERLAP`: "This event already has dates in this country that share a day." / "لهذه المناسبة تواريخ في هذه
    الدولة تشارك يوماً."
  - `DP-CAL-KEY`, `DP-CAL-NAME`, `DP-CAL-COUNTRY`, `DP-CAL-DAYS`, `DP-CAL-NOT-FOUND`: one short message each (key format,
    both names needed, three-letter country, both days needed, "This event was removed by someone else.").
  - Any other failure: the server's `message`.
- **Labels** (the BackOffice help article `14-demand-planning.md#event-calendar` quotes them; keep them exactly):

  | EN | AR |
  |---|---|
  | Event calendar | تقويم المناسبات |
  | Event | المناسبة |
  | Name (English) | الاسم (بالإنجليزية) |
  | Name (Arabic) | الاسم (بالعربية) |
  | Country | الدولة |
  | Year | السنة |
  | First day | اليوم الأول |
  | Last day | اليوم الأخير |
  | Days | الأيام |
  | Add event | إضافة مناسبة |
  | Change | تعديل |
  | Remove | حذف |
  | Save | حفظ |

- The save's answer also says whether the copy for the operations database followed (`mirrored`, `mirrorNote`). The page
  does NOT show it (the night catches up); keep it out of the UI.

## The wire contract (SIS.Api, cookie session; all answers `HttpGeneralResponse` - the payload in `data`)

Every route is absent (404) unless `DemandPlanning:Home` = `X` on the server.

| Door | Grant | Body | `data` |
|---|---|---|---|
| `GET DemandPlanning/Calendar/Events?country=&year=` | `BackOfficeScreen[DemandPlanning, 03]` (view) | - | `DpCalendarListView` |
| `POST DemandPlanning/Calendar/Events` | `BackOfficeScreen[DemandPlanning, 01]` (edit the event calendar) | `DpCalendarEventRequest` | `DpCalendarSaveResult` |
| `PUT DemandPlanning/Calendar/Events/{eventId}` | same (01) | `DpCalendarEventRequest` | `DpCalendarSaveResult` |
| `DELETE DemandPlanning/Calendar/Events/{eventId}` | same (01) | - | `DpCalendarSaveResult` (the removed row) |

`country` empty = every country; `year` absent = every year (a row is listed in a year when any of its days is in it).

```ts
interface DpCalendarEventView {
  eventId: string        // ULID (26)
  eventKey: string       // 'ramadan', 'eid_al_fitr', ... (<= 40, [a-z0-9_])
  nameEn: string         // <= 100
  nameAr: string         // <= 100, Arabic
  country: string        // 'KSA' | 'BHR' | any 3 upper-case letters
  firstDay: string       // 'yyyy-MM-ddT00:00:00' (local, no zone)
  lastDay: string        // inclusive
  days: number           // lastDay - firstDay + 1
  changedTime: string    // local timestamp
  changedBy: string      // user id
}
interface DpCalendarListView { events: DpCalendarEventView[]; countries: string[]; canEdit: boolean }
interface DpCalendarEventRequest {
  eventKey: string; nameEn: string; nameAr: string; country: string
  firstDay: string       // send 'yyyy-MM-dd' (a plain date; never an ISO instant with Z)
  lastDay: string
}
interface DpCalendarSaveResult { event: DpCalendarEventView; mirrored: boolean; mirrorNote: string }
```

Refusals: HTTP 400, `data: { code, eventId }` (`eventId` = the clashing occurrence on `DP-CAL-OVERLAP`, else `''`), and a
`message`. The server trims, lower-cases the key, upper-cases the country, clamps names to 100 and refuses:
`DP-CAL-KEY`, `DP-CAL-NAME`, `DP-CAL-COUNTRY`, `DP-CAL-DAYS` (a day missing), `DP-CAL-ORDER` (last before first),
`DP-CAL-OVERLAP` (the same key + country already has a row sharing a day; adjacent days are fine), `DP-CAL-NOT-FOUND`.
403 without the grant.

## Proof

- [ ] list renders the rows, filters in the address, Arabic names RTL · vitest
- [ ] `canEdit` false hides Add / Change / Remove; true shows them · vitest
- [ ] add, change, remove call the doors above with the request shape (dates as `yyyy-MM-dd`) and reread the list · vitest
- [ ] `DP-CAL-ORDER` and `DP-CAL-OVERLAP` show their messages, the form keeps its values · vitest
- [ ] i18n keys test (EN/AR) · vitest
- [ ] walked on test against BackOffice `spec5129` (SQL `5136_create_dp_calendar_event.sql` and the calendar grant seed
      applied)

## Boundaries

The doors, the table, the grant and the mirror are BackOffice 5136; the help article is updated there
(`Services/SIS.Api/Help/analytics/{en,ar}/14-demand-planning.md#event-calendar`). Analytics' calendar views move in
BackOffice 5140.

## Done when

The boxes are ticked.

## Blocked by

BackOffice 5136.
