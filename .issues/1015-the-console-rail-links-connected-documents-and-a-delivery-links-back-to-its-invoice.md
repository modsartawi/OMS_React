---
status: open
spec: BackOffice 4695
blocked-by: 1013, BackOffice 4699
---

# 1015: The console's rail links its connected documents, and a delivery links back to its invoice

From BackOffice spec 4695. Prototype: branch `prototype/pos-transaction-console`.

## What to build

**Connected rail** (the start column of layout B). One card per `connected[]` document, showing kind, key, state and
`source` (the table it came from, in small print). Each card links to its own screen:

| Document | Opens |
|---|---|
| original / return / exchange | inside the console |
| delivery | `/oms/delivery/:no` |
| order | `/oms/document/:no` |
| shadow trx | Retail Invoice |
| SAP | the IDoc inspector |
| insurance | `/insurance/invoices?q=<authorizationId>` |
| Nphies | `/nphies/undispense?authId=`, only to holders of `Nphies:03`; everyone else gets a tooltip |

`unavailable` documents show greyed, with "could not be read".

**The delivery back-link.** `DocumentDetailsPage` (both routes) calls `GET PosTransactionConsole/ByDelivery` and shows
an **Invoice** link per transaction, only to holders of `PosTransactionConsole:03`. This is a cross-feature read, so
it goes through `core/`, per the feature-structure rule.

## Proof

- [x] `each connected kind maps to its route, and Nphies degrades to a tooltip without the grant` · vitest
- [x] `an unavailable document renders greyed` · vitest
- [x] `the delivery page shows Invoice only with the grant` · vitest
- [ ] Walk: a delivery-billed dev transaction → delivery → back to the invoice

## Comments

### 2026-12-04: built against the spec 4695 contract, before door 4699 (owner's call)

Built on branch `t1015` while BackOffice 4699 (`connected[]` + `ByDelivery`) was not yet written, so both are exercised
through fixtures: `connected.test.ts` / `core/pos-transactions/by-delivery.test.ts` / `oms/document/pos-invoice.test.ts`
(vitest, the three boxes above), and the stubbed Playwright drive `tools/pos-transactions-drive.mjs` (LTR + RTL at 1440
and 1024 px; sections 4 and 5 are this ticket's), both serving `__fixtures__/connected.ts`. **Status stays `open`: the
walk against the dev SIS.Api waits for 4699.**

**Contract choices the spec left open** (`connected.ts` and `core/pos-transactions/by-delivery.ts` read exactly these;
reconcile on the BackOffice side or here):

1. `connected` sits on the console answer beside `header` / `lines` / `conditions` / `tenders`, as an array. A door that
   serves no `connected` field reads as "not served yet" (the rail keeps 1013's sentence); `[]` reads as "nothing
   connected".
2. `kind` codes (the prototype's): `original`, `return`, `exchange`, `delivery`, `order`, `shadow`, `sap`, `billing`,
   `shift`, `insurance`, `nphies`. An unknown kind is shown with its code and no link.
3. `key` = the document's own number (the other `TransactionId`, the delivery no, the order no, the RetailTrx
   `TrxNumber`, the IDoc number without leading zeros, `CreatedDocumentNo`, the shift id, the authorization id).
   `label` = one line of the server's words about it (for original / return / exchange: **the receipt number**, which
   the card shows instead of the 26-character id; delivery: its type; SAP: status text and billing number; shift: the
   business day; Nphies: the note). Shown as data, not translated.
4. `state` = the source's own code, shown raw (`Invoiced`, `53`, `PROCESSED`, `CLOSED`, `READY_TO_UNDISPENSE`), `''` when
   it has none; `unavailable` = the source could not be read (greyed, "could not be read", no link).
5. `link` = the ONE value the route takes, `null` / `''` when there is none:
   - original / return / exchange → the `TransactionId` → `/pos/transactions/:id`;
   - delivery → the delivery no → `/oms/delivery/:no`; order → the order no, null when OMS has no such document →
     `/oms/document/:no`; **billing → `CreatedDocumentNo` → `/oms/document/:no`** (assumed: the billing document is an
     OMS document);
   - shadow → the receipt number (= `TrxNumber`) → `/reports/invoice?store=<header.storeId>&trx=`; SAP → the receipt
     number → `/reports/idoc-inspector?store=<header.storeId>&trx=` (the store is the console header's, so `link` carries
     one value);
   - insurance → the authorization id → `/insurance/invoices?q=`; Nphies → the authorization id →
     `/nphies/undispense?authId=`, only for `Nphies:03`, else a tooltip naming the id;
   - shift → `null` (no shift page in phase 1).
6. `ByDelivery`: a bare array of `{ transactionId, storeId, receiptNumber, kind, state }` (a `{ rows }` envelope is read
   too), the console's codes for `kind` / `state`. A row without a `transactionId` is dropped. A `Return` /
   `ExchangeReturn` row is labelled "Return", any other "Invoice".

**Where it landed**
- The rail: `ConnectedRail.tsx` over `connected.ts` (`readConnected`, `connectedView`); `wire.ts` `readConsole` reads
  `connected`.
- The back-link: the door, its reader and the console address are in `src/core/pos-transactions/` (`by-delivery.ts`,
  `access.ts` — `canViewPosTransactions` and `posTransactionPath` moved there; the feature's `access.ts` / `paths.ts`
  re-export them). Document Details draws `PosInvoiceLinks` in its header beside Refresh, asking only when the payload is
  a delivery (category `D`, either route) and the reader holds `PosTransactionConsole:03` (`pos-invoice.ts`). A failed
  ByDelivery read draws nothing.
- Retail Invoice now opens on `?trx=&store=` and searches it at once (`criteriaFromLink`), so the shadow card lands on
  the invoice rather than an empty toolbar.
- OverviewTab's original / exchange links were **left** (they duplicate the rail; removing them is a one-hunk follow-up,
  kept out to keep the 1014 merge small).

**2026-12-04: spec 4695 review.** The rail's state is now a word with a tone (`connectedStateText` /
`connectedStateSev` in `words.ts`, en + ar):
- `found` ok, `notFound` mute, `deleted` bad.
- IDoc / billing `pending` warn, `failed` bad, `processed` ok.
- Shift `OPEN` go, `CLOSED` ok.
- 4649's undispense `Ready` / `Pending` warn, `Failed` bad, `Done` ok.
- A transaction's state uses the console's own state word.
- Anything else is shown raw.

The fixture now uses the door's labels, keys and links:
- the shadow and SAP are keyed by receipt;
- the order link is the OMS document number;
- the billing label reads `billing document X · delivery Y`;
- Nphies is linked only while Ready / Pending / Failed;
- an original that cannot be found is `notFound` with no link.
