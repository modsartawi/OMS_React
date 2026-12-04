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

- [ ] `each connected kind maps to its route, and Nphies degrades to a tooltip without the grant` · vitest
- [ ] `an unavailable document renders greyed` · vitest
- [ ] `the delivery page shows Invoice only with the grant` · vitest
- [ ] Walk: a delivery-billed dev transaction → delivery → back to the invoice
