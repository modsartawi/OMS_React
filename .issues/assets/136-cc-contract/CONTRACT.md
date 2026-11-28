# The web call-center session API — frozen contract v1.15 (v1.12's shortfall half proposed)

> Asset of [136](../../136-session-api-contract.md), map [126](../../126-web-call-center.md).
> Frozen 2026-07-27 at v1.0; **v1.1** adds the fulfilment-mode axis
> ([154](../../154-fulfilment-mode-and-store-choice.md), additive — see [§10](#10-amendments));
> **v1.3** adds the opening gate — nothing enters an order with no caller and no chosen store
> ([175](../../175-nothing-enters-an-unaddressed-order.md), additive);
> **v1.4** adds the collection axis — cash on delivery or paid online
> ([155](../../155-payment-type-cod-or-online.md), additive);
> **v1.5** makes a waived delivery fee say why it was waived
> ([156](../../156-delivery-fee-shared-rule.md), additive);
> **v1.6** adds the price check — what an item costs, without adding it
> ([157](../../157-price-check.md), additive);
> **v1.7** adds stock at other stores, read-only
> ([158](../../158-stock-in-other-stores.md), additive);
> **v1.9** names the two address-book writes that are order acts
> ([179](../../179-the-address-editor-and-its-capture-contract.md), additive);
> **v1.12** (proposed, server half unbuilt) makes a near-miss say when it qualified but its reward has
> no product to land on — the **get-side shortfall**
> ([412](../../412-a-qualified-promotion-names-the-reward-it-is-waiting-for-spec.md), additive — see
> [§3.6](#36-getshortfall--qualified-and-waiting-for-a-reward-product-v112)), and adds the on-demand
> read of one reward arm's products ([§3.7](#37-resolvereward--one-reward-arms-products-v112)).
> **v1.13** adds `totals.beforeDiscount` and `totals.discount`, so the receipt can print the
> original amount and the discount without subtracting
> ([983](../../983-the-console-is-built-around-the-caller-spec.md) C1, additive — see [§2.1](#21-field-rules)),
> and the attached caller's last orders and usual items
> ([983](../../983-the-console-is-built-around-the-caller-spec.md) C2, additive — see
> [§3.8](#38-customerhistory--the-callers-last-orders-and-usual-items-v113)).
> **v1.14** (built, BackOffice pricing2 610d7354a) gives each near-miss the offer's own facts — its
> definition, units, end date and audience — and rules that `nearMisses[].offerId` is never blank
> ([995](../../995-the-agent-reads-an-offer-the-way-the-caller-hears-it-spec.md) C1/C2, additive plus an owner
> ruling — see [§3.1](#31-two-surfaces-one-pass) and [§10](#10-amendments)).
> v1.14 also adds one read, `OfferWhatIf` — the basket priced as if the offer were completed, the
> only money the offers region may show, and only in the offer sheet
> ([995](../../995-the-agent-reads-an-offer-the-way-the-caller-hears-it-spec.md) C3 — see
> [§3.9](#39-offerwhatif--the-basket-priced-as-if-the-offer-were-completed-v114)).
> **v1.15** makes the order type a session fact — an ordinary phone order, **Wasfaty** or **Nphies** — set
> by one verb that switches promotions and coupons off and back on
> ([1006](../../1006-wasfaty-and-nphies-orders-from-the-call-center-console-spec.md) D3/D10, additive — see
> [§2.8a](#28a-ordertype--the-order-type-v115)). Its prescription, payment, fee, store and submit halves
> follow in the same minor (BackOffice 4486–4488, all landed).
> **This document is the single source of truth for both tracks.**
> Client track: `oms-react` `features/callcenter/`. Server track: SIS.Api + `SIS.Pricing`
> (BackOffice [785](C:\Work\DMSCO\BackOffice\.issues\785-web-cc-engine-session.md),
> [786](C:\Work\DMSCO\BackOffice\.issues\786-web-cc-submission-path.md),
> [787](C:\Work\DMSCO\BackOffice\.issues\787-web-cc-promotion-guidance-engine.md),
> [798](C:\Work\DMSCO\BackOffice\.issues\798-plant-rebind-door.md),
> [799](C:\Work\DMSCO\BackOffice\.issues\799-cc-item-search-endpoint.md),
> [801](C:\Work\DMSCO\BackOffice\.issues\801-callcenter-web-door.md),
> [804](C:\Work\DMSCO\BackOffice\.issues\804-cc-session-contract-server-obligations.md)).
> Change it only through [§9 Revision protocol](#9-revision-protocol).

---

## 0. The ten laws

Everything below is a consequence of these. If an example and a law disagree, the law wins.

1. **The client sends intent, never money.** No verb accepts a price, discount, condition amount,
   fee, or total. Amounts are one-way: engine → client, display only. (Map note 3.)
2. **Every mutating verb returns the whole `SessionState`.** The server has just resumed, mutated
   and persisted the transaction — the projection is in hand. `getState` exists for refresh,
   recovery, reload and second-tab only. There is no delta protocol and no client-side patching.
3. **Every mutating verb carries a client-minted `requestId` (ULID).** A retry resends the *same*
   id and is never re-applied; it returns the current state with `replayed: true`.
4. **Every verb carries an explicit `transactionId`**, validated as the caller's and as `Open`.
   Implicit "my current order" resolution does not exist.
5. **"Are you sure" is a success, not a failure.** A verb that needs confirmation returns `200`
   with the **unchanged** state plus a `pendingConfirmation` block carrying a `confirmToken`.
   Re-sending the verb with that token commits exactly the previewed change.
6. **A guardrail refusal is a business outcome**, never a crash — non-2xx carrying the SIS.Api
   envelope with `success:false` and a machine code from [§7](#7-error-taxonomy).
7. **`SESSION_BUSY` is routine.** The 15 s strict claim is the cross-pod mutex; a collision is a
   business outcome with `retryAfterMs`, retried by the client automatically and bounded.
8. **The transaction is the draft.** There is no save, no draft store, no session/login verb. The
   agent's identity rides the auth cookie; the "session" is the engine transaction.
9. **One active order per agent.** A second `open` is refused with the existing order's identity;
   the agent chooses resume or abandon-and-open-fresh. Never a silent auto-resume.
10. **Every response carries `contractVersion`.** Unknown fields are ignored by rule; a major
    mismatch is a client hard stop.

---

## 1. Transport, door, and shape

| | |
|---|---|
| **Tag / prefix** | `CallCenterWeb/*` — one tag, one filter, one probe ([137](../../137-callcenter-web-door.md)) |
| **Auth** | Cookie session **only**. The filter requires the cookie branch *explicitly* — an `IsNullOrEmpty(UserId)` check alone grant-checks a service account ([134](../../134-access-and-authorization.md)) |
| **Grant** | `CallCenterConsoleView` = `BackOfficeScreen[CallCenter,03]`, role `CALL_CENTER_AGENT`. One grant admits every verb including submit |
| **Envelope** | The universal `HttpGeneralResponse<T>` — `{ statusCode, success, message, errors[], data }`. All client access through `src/core/api.ts` per `.claude/rules/api-envelope.md` |
| **Method** | `POST` for every mutating verb (they all carry a `requestId` body). `GET` for the five pure reads (four before v1.6's `PriceCheck`) |
| **Ids** | `transactionId` is the engine's ULID (26 chars). `requestId` is a client-minted ULID. `lineId` is the engine line identity as projected — opaque to the client |

### 1.1 The verb table

| Verb | Method + route | Body / query | Returns |
|---|---|---|---|
| open | `POST CallCenterWeb/Open` | `{ requestId }` | `OpenResult` |
| abandon | `POST CallCenterWeb/Abandon` | `{ transactionId, requestId }` | `AbandonResult` |
| submit | `POST CallCenterWeb/Submit` | `{ transactionId, requestId, confirmToken? }` | `SubmitResult` (v1.15: may ask `activePrescription`, [§5.3](#53-kind-activeprescription)) |
| addItem | `POST CallCenterWeb/AddItem` | `{ transactionId, requestId, itemNumber, qty, uom?, confirmToken? }` | `SessionState` |
| changeQty | `POST CallCenterWeb/ChangeQty` | `{ transactionId, requestId, lineId, newQty, confirmToken? }` | `SessionState` |
| voidLine | `POST CallCenterWeb/VoidLine` | `{ transactionId, requestId, lineId }` | `SessionState` |
| changeUom | `POST CallCenterWeb/ChangeUom` | `{ transactionId, requestId, lineId, uom }` | `SessionState` |
| attachCustomer | `POST CallCenterWeb/AttachCustomer` | `{ transactionId, requestId, customerId }` | `SessionState` |
| removeCustomer | `POST CallCenterWeb/RemoveCustomer` | `{ transactionId, requestId }` | `SessionState` |
| applyCoupon | `POST CallCenterWeb/ApplyCoupon` | `{ transactionId, requestId, couponCode }` | `SessionState` |
| removeCoupon | `POST CallCenterWeb/RemoveCoupon` | `{ transactionId, requestId, couponCode }` | `SessionState` (v1.10, [§2.7](#27-the-redeemed-coupon-v110)) |
| setAddress | `POST CallCenterWeb/SetAddress` | `{ transactionId, requestId, addressNumber, confirmToken? }` | `SessionState` |
| setStore | `POST CallCenterWeb/SetStore` | `{ transactionId, requestId, storeCode, confirmToken? }` | `SessionState` |
| setFulfilment | `POST CallCenterWeb/SetFulfilment` | `{ transactionId, requestId, mode }` | `SessionState` |
| setPaymentType | `POST CallCenterWeb/SetPaymentType` | `{ transactionId, requestId, paymentType }` | `SessionState` |
| setSlot | `POST CallCenterWeb/SetSlot` | `{ transactionId, requestId, slotId \| null, day?, description?, from?, to? }` | `SessionState` |
| setDocumentSource | `POST CallCenterWeb/SetDocumentSource` | `{ transactionId, requestId, documentSource, sourceReference }` | `SessionState` |
| setOrderNote | `POST CallCenterWeb/SetOrderNote` | `{ transactionId, requestId, note \| null }` | `SessionState` |
| setOrderType | `POST CallCenterWeb/SetOrderType` | `{ transactionId, requestId, orderType, confirmToken? }` | `{ state: SessionState, removed { coupons[], promotions } }` (v1.15, [§2.8a](#28a-ordertype--the-order-type-v115)) |
| setPrescription | `POST CallCenterWeb/SetPrescription` | `{ transactionId, requestId, patientId, reference }` | `SessionState` (v1.15, [§2.8a](#28a-ordertype--the-order-type-v115)) |
| getState | `GET CallCenterWeb/State` | `?transactionId=` | `SessionState` |
| resolvePrereq | `GET CallCenterWeb/ResolvePrereq` | `?transactionId=&offerId=` | `PrereqResolution` |
| resolveReward | `GET CallCenterWeb/ResolveReward` | `?transactionId=&offerId=&armId=` | `RewardResolution` (v1.12 proposed, [§3.7](#37-resolvereward--one-reward-arms-products-v112)) |
| itemSearch | `GET CallCenterWeb/ItemSearch` | `?transactionId=&query=` | `ItemSearchResult` ([799](C:\Work\DMSCO\BackOffice\.issues\799-cc-item-search-endpoint.md)) |
| priceCheck | `GET CallCenterWeb/PriceCheck` | `?transactionId=&itemNumber=` | `PriceCheckResult` (v1.6, [§3.4](#34-pricecheck--what-an-item-costs-without-adding-it)) |
| stockElsewhere | `GET CallCenterWeb/StockElsewhere` | `?transactionId=&itemNumber=` | `StockElsewhereResult` (v1.7, [§3.5](#35-stockelsewhere--who-else-has-it-read-only)) |
| customerHistory | `GET CallCenterWeb/CustomerHistory` | `?transactionId=` | `CustomerHistory` (v1.13, [§3.8](#38-customerhistory--the-callers-last-orders-and-usual-items-v113)) |
| offerWhatIf | `GET CallCenterWeb/OfferWhatIf` | `?transactionId=&offerId=` | `OfferWhatIf` (v1.14, [§3.9](#39-offerwhatif--the-basket-priced-as-if-the-offer-were-completed-v114)) |
| access | `GET CallCenterWeb/Access` | — | `{ canOpenConsole: boolean }` |

**Ruled out of phase 1** (map note 5): `replaceLine`, placeholder/text lines, prescription controls.
**No verb accepts an amount** — map note 4 is enforced by the absence of any such field here.

The header *reference* reads (`Cities`, `Districts`, `AddressLabels`, `DocumentSources`,
`DocumentTypes`, `StoreDetails`, `AvailableSlots`, `SlotIsActive`) stay on their existing shared
routes and are **not** part of this contract — 137 ruled them off the door. The nine PII/write
routes that *are* on the door (`CallCenterWeb/CustomerAddresses*`, `MyDocumentSources`, loyalty
lookup) are specified by [801](C:\Work\DMSCO\BackOffice\.issues\801-callcenter-web-door.md), not
here; this contract only states their ordering constraint ([§6.3](#63-the-attach-before-address-ordering-constraint)).

### 1.2 Where the state comes from

`SessionState` is a **join of two stores** ([§6.4](#64-two-stores-one-projection)):

```
PosTransactionHeader + lines   (engine snapshot, HQ store DB)  → plant, origin, lines,
                                                                 pricing, promotions, version
CallCenterSession              (SIS.Api, keyed by transactionId) → customer, address, slot,
                                                                 documentSource, sourceReference,
                                                                 orderNote, hasBelowAtp,
                                                                 requestId ledger, confirm tokens
```

> ✅ **This split was reviewed and STANDS** —
> [178](../../178-the-transaction-absorbs-the-sidecar.md), 2026-07-28. It was reopened on an owner
> ruling to move everything into the `PosTransaction` snapshot, and the grounding argued the other
> way: the `requestId` ledger and the confirm tokens **cannot** live in the snapshot, because §5's
> ask half deliberately never flushes (the previewed instance *"must be discarded without
> `SaveAsync`"*) — so a sidecar would survive holding them, and [§6.4](#64-two-stores-one-projection)
> would survive with it. Absorption would have paid engine risk and removed no hazard. The owner
> withdrew the ruling: **the sidecar is the home for every non-engine field, extended by adding
> columns, and the engine is not touched.** Add a field here by adding a column, not by reshaping the
> snapshot.

---

## 2. `SessionState` — the projection the whole UI renders

```jsonc
{
  "contractVersion": "1.0",
  "transactionId": "01JC8Q4KYZ3M7N2P5R8T1V6W9X",
  "version": 12,                  // engine header version; strictly increasing
  "etag": "01JC8Q…-12",           // transactionId + version; opaque staleness token
  "status": "open",               // open | submitted | abandoned
  "replayed": false,              // true when this response is a requestId replay (§4)

  "header": {
    "deliveryType": "Delivery",   // Delivery | PickInStore — v1.1, §2.2
    "plant": "1101",              // fulfilment store — engine-bound, rebindable (§5)
    "plantName": "Al Malqa",               // server-supplied always — a delivery-only store (1402) is
                                           // in no client-held list, so the client cannot name it
    "plantSource": "derivedFromAddress",   // v1.3, four values — §2.3
                                           // seededAtOpen | derivedFromAddress | operatorOverride | chosenForPickup
    "origin": "C000",             // sticky, server constant (128)
    "documentType": "CLCN",
    "register": "WEB-a.alharbi",
    "operatorId": "a.alharbi",
    "entryStore": "1001",         // the agent's switcher store, unmodified (133)
    "openedAt": "2026-07-27T09:14:03Z",
    "customer": {                 // null until attachCustomer
      "customerId": "0001234567",
      "name": "…",
      "mobile": "+9665…",
      "loyaltyAttached": true
    },
    "address": {                  // null until setAddress; unreachable before customer (§6.3)
      "addressNumber": "77120",
      "label": "Home",
      "cityCode": "0021", "cityName": "Riyadh",
      "districtCode": "R-114", "districtName": "Al Malqa",
      "line": "…"
    },
    "slot": { "slotId": "2026-07-28#S3", "from": "18:00", "to": "21:00", "isActive": true },
    "documentSource": "CALLCENTER",
    "sourceReference": "CRM-889231",
    "paymentType": "CashOnDelivery",       // v1.4 — CashOnDelivery | Online | Receivable — §2.4
                                           // Receivable is RESERVED: no phase-1 path produces it
    "paymentTypeForcedReason": null,       // v1.4 — null while the agent may choose; a typed code
                                           // when the server has decided for them (§2.4);
                                           // v1.15: "orderType" on Wasfaty / Nphies (§2.8a)
    "orderNote": null,            // v1.3 — free text, CC2's OrderNote; never price-affecting
    "orderType": "Ordinary",      // v1.15 — Ordinary | Wasfaty | Nphies, set by setOrderType (§2.8a)
    "prescription": null,         // v1.15 — { patientId, reference } once setPrescription stored them; kept on
                                  // every type (§2.8a)
  "retainedAddressLabel": null, // v1.8 — the LABEL of the address the sidecar holds while the
                                // order collects; non-null only under PickInStore (§2.6)
    "hasBelowAtp": true,          // any line added or re-frozen below availability (§5.2)
    "coupons": [                  // v1.10 — every coupon this order HOLDS, `[]` never null (§2.7)
      { "code": "SAVE20",         // what the AGENT typed — NOT the engine's PromotionCouponCode,
                                  // which holds the campaign MATERIAL (COUPT173)
        "description": "20% off oral care",   // the campaign's words, or null — null is ordinary
        "amount": -8.40 }         // PromotionCouponDiscount summed over the lines it touched
    ]
  },

  "lines": [
    {
      "lineId": "L1",
      "itemNumber": "100001",
      "description": "…", "description2": "…",
      "qty": 2,
      "uom": "EA",
      "uomOptions": ["EA", "BOX"],
      "unitPrice":   { "net": 12.00, "gross": 13.80 },   // display only
      "lineTotal":   { "net": 24.00, "gross": 27.60 },
      "conditions": [                                    // per-line pricing detail
        { "type": "ZVKP", "description": "Store price", "value": 12.00, "isStatistical": false },
        { "type": "MWST", "description": "VAT 15%",     "value": 3.60,  "isStatistical": false }
      ],
      "promotions": [ { "offerId": "BBY-4471", "description": "70% 2nd PCS", "amount": -8.40 } ],
      "atpAtScan": { "quantity": 5, "frozenAt": "2026-07-27T09:15:41Z", "known": true },
      "belowAtpAtScan": false,
      "warnings": []
    }
  ],

  "totals": {                     // display only, engine-computed
    "beforeDiscount": 32.40,      // v1.13 — ex-VAT, before any discount — §2.1
    "discount": 8.40,             // v1.13 — positive; beforeDiscount − discount = net
    "net": 24.00, "vat": 3.60, "gross": 27.60,
    "deliveryFee": {
      "amount": 15.00, "waived": false,
      "waivedReason": null,       // v1.5 — non-null exactly when waived is true — §2.5
      "thresholdGross": 200.00, "conditionType": "DFEE"
    },
    "payable": 42.60
  },

  "firedPromotions": [
    { "offerId": "BBY-4471", "description": "70% 2nd PCS", "amount": -8.40, "lineIds": ["L1"] }
  ],

  "nearMisses": [                 // §3 — items resolved on demand, never inline
    {
      "offerId": "BBY-5510",
      "description": "Buy 2 get 1 free — oral care",
      "isReady": false,
      "progress": { "have": 1, "need": 2 },
      "prereq": { "kind": "grouping", "groupingId": "G-8812", "eligibleCount": 42 },
                                  // v1.10 adds a FOURTH kind, "coupon" — §2.7's second half
      "skipReason": null          // §3.2 typed category when the offer was not evaluated
                                  // v1.12 — getShortfall?, rewardLink?, rewards?, couponsSpent?
                                  // on a qualified offer whose reward has no target (§3.6)
    }
  ],

  "pendingConfirmation": null,    // §5 — a confirm-token block, or null

  "capabilities": {               // what the server will accept right now — drives enablement
    "canAddItem": true,           // v1.3 — caller attached AND store chosen (§2.3)
    "canSubmit": false, "canChangeStore": true,
    "canOpenAddressBook": true,
    "canChangeFulfilment": true,  // v1.1 — true whenever status is open (§2.2)
    "canChangePaymentType": true, // v1.4 — open AND paymentTypeForcedReason == null (§2.4)
    "canConfirmSeededStore": false, // v1.3 — the one-click "yes, this store", PickInStore only (§2.3)
    "canPriceCheck": true,        // v1.6 — same predicate as canAddItem (§3.4); also gates §3.5
    "canApplyCoupon": true,       // v1.10 — canAddItem's predicate, and for a sharper reason
                                  // than symmetry: the redemption is stamped with the ORDER'S
                                  // PLANT in the coupon service's ledger, permanently (§2.7)
    "canRemoveCoupon": false,     // v1.10 — open AND the order holds one AND the reversal leg
                                  // is available. NOT derivable from coupons.length (§2.7)
    "capabilityReasons": {},      // v1.8 — why a can* above is false, keyed by its name (§2.6)
    "submitBlockers": ["MISSING_SLOT"],
    "orderTypes": ["Ordinary", "Wasfaty", "Nphies"] // v1.15 — what setOrderType accepts here (§2.8a)
  }
}
```

### 2.1 Field rules

- **`version` / `etag`.** `version` is the engine header version, blind-incremented on every
  `SaveAsync` (127 finding 1). The client stores the latest and **never acts on an older one**: a
  response whose `version` is lower than the one already rendered is discarded, not applied. This
  is what keeps a slow response that arrives after a fast one from rewinding the screen.
- **`replayed`.** True only on a `requestId` replay. The client renders identically; it exists so
  the console can suppress a duplicate toast and so the fixture/conformance test can assert it.
- **Money is never client-computed.** `totals` is engine truth. The client must not sum `lines`.
- **`beforeDiscount` / `discount` (v1.13, [983](../../983-the-console-is-built-around-the-caller-spec.md)
  C1, BackOffice [4454](C:\Work\DMSCO\BackOffice\.issues\4454-callcenter-session-totals-carry-before-discount-and-discount.md)).**
  Both money, both from the **same** engine run (`SimulationResultHeader`) that gives `net`:
  `beforeDiscount` is the ex-VAT amount before any discount (`GrossValue`, or `net − TotalDiscount`
  where the procedure has no gross step), `discount` the total discount as a **positive** amount.
  **Invariant, held by the server: `beforeDiscount − discount = net`** to the currency's decimals.
  The delivery fee is in neither (786 §2: the fee is not an engine line). The client prints them
  and never does that sum. **Absent on a v1.12 server** — the receipt then hides Original and
  Discount rather than deriving them; a client sees both or neither.
- **v1.15 (walk 1010, 2026-11-28): `unitPriceBeforeDiscount { net, gross }`** — ONE unit before any
  discount (`GrossValue` per unit; gross with the line's own VAT ratio). It is the console's *Price*
  column, beside the *Discount* column. `unitPrice` keeps its meaning — after discount, per unit — so it
  still equals the price check's (§3.10). Additive: a client falls back to `unitPrice.gross`.
- **`unitPrice`/`lineTotal` carry `net` and `gross`** because `MWST` is a separate 15% condition —
  the same fact that makes item search's `estimatePriceExVat` read ~13 % under the basket line
  ([131](../../131-item-search-endpoint.md)). The console labels the two differently.
- **`atpAtScan` is frozen** at add and re-frozen on rebind ([129](../../129-rebind-store-door.md)),
  never live. `known:false` means the stock service degraded — never a block (287's rule).
- **`capabilities`** is advisory-but-authoritative: it is derived from the same predicates the verbs
  enforce, so the console never has to re-implement a rule. A client that ignores it gets a typed
  refusal, not a wrong order.
- **Get-side promotion fields** (`nearMisses[].prereq.kind === 'condition'`) ship in v1.0 but stay
  **absent** until 787-C lands; the client degrades, the pattern `AppliedBonusBuy.applications?`
  already uses in this repo ([130](../../130-potential-bby-prerequisites.md)).
- **`wouldSave` does not exist and will not be added.** Spec 574 US26: carry the discount
  *definition*, never a fabricated savings total. 🚩 This repo's `promo-view.ts:368` currently
  prints a percent as money — it must be fixed before `promo-view.ts` graduates to `@/core/`.

### 2.2 `deliveryType` — the fulfilment axis (v1.1)

Added by [154](../../154-fulfilment-mode-and-store-choice.md); both modes are in phase 1. Written to
the CLCN header exactly as `Cc2DocumentHeaderBuilder.cs:29-31` writes it today. For CLCN both modes
are always permitted — [132](../../132-header-capture-inventory.md) ruled the policy side a no-op.

**The flip never moves the plant.** This is the whole reason the axis is additive rather than a new
door. `setFulfilment` changes the mode and nothing else; the order keeps the plant it already has, so
it does not re-price and cannot refuse. Every money-affecting consequence rides machinery that
already exists:

| | Delivery → PickInStore | PickInStore → Delivery |
|---|---|---|
| Plant | unchanged | **re-derived** from the retained address |
| Confirmation | none — nothing moved | the existing `storeChange` ([§5.1](#51-kind-storechange)) **if** the plant moves and lines exist |
| Address | retained in the sidecar, **not written** to the header | back in force |
| Slot | cleared | reloadable |
| Delivery fee | 0 | recomputed |

- **`canChangeFulfilment` is true whenever `status` is `open`** — there is no lines-exist gate. WPF
  has none either: its gate is `OrderFormStatus != New` (`NewOrderController.cs:805-808`) and CC2's
  `IsFulfillmentEnabled => IsNewMode && !IsDeliveryOnly`, both of which mean *edit mode*, not basket
  state. The question could not arise in WPF at all — CC2's view models hold **no line entry**; the
  header is captured and handed to POS, which rings the items afterwards. A caller who says "actually
  I'll collect it" after items are rung is a real call, and forcing an abandon-and-re-key would be a
  regression against a console that never had the problem.
- **Under `PickInStore` the store is chosen, not derived.** It is the existing `setStore` verb
  unchanged — no new verb — over the **whole estate, unfiltered**, which is CC2's behaviour today
  (`GetStoreAreas()` is an uncached-once, unfiltered `StoreDetails` read). 134's ruling that the grant
  carries no store dimension **stands**: its reasoning was that there was nothing to constrain
  because the store was derived, and under pickup the material constraint becomes 129's atomic
  refusal instead — a store where any line does not price refuses the whole rebind.
- **No new opening move.** Map note 6 (`PcHeader.Plant` binds once at open) is already satisfied
  regardless of mode: `open` seeds the plant from the agent's `entryStore` and returns
  `canAddItem: true` (fixture 01). Pickup does **not** require the agent to choose a store before the
  first item, and 135's caret-on-the-phone-field opening ruling is untouched.
- **Address and slot are absent under pickup, not optional.**
  `Cc2DocumentHeaderBuilder.cs:81-83` — *"Pick-in-store has no shipping address (legacy parity)"* —
  and `RequiresSlot(bool isDelivery) => isDelivery` on `OrderKindStrategyBase`. The console hides both
  regions (CC2 collapses the address `LayoutItem` outright, `CallCenter2View.xaml:322`), and
  `submitBlockers` therefore carries neither `NO_ADDRESS` nor `MISSING_SLOT` while the order is
  pickup. Showing an optional address would be worse than hiding it: the builder discards it, so the
  agent would watch data they keyed vanish from the order.
- **The retained address is why the flip back is cheap.** CC2 keeps `_lastAddress` and re-derives
  from it (`StoreSelectionVM.ReDeriveAsync()`), so a caller changing their mind twice costs no
  re-keying. The sidecar holds it; the header does not.
- **`deliveryFee` is 0 under pickup by a predicate that already exists**, not by a new rule:
  `POSController.NewPos.cs:8977` computes
  `fee = subSourceCarriesFee && isDelivery && underThreshold ? ShippingAmount : 0m` for the
  `CallCenterOrder` doctype. The server half reuses that predicate against the session's mode.
  ([156](../../156-delivery-fee-shared-rule.md) owns the rule's move into shared code.)

⚠ **Open, not ruled here:** a pickup order has **no collection time** — neither WPF nor this contract
can answer "when can I collect?". Recorded on 154 rather than invented here.

⚠ **Superseded by v1.3:** 154's second open note — *"`plantSource` says `operatorOverride` at `open`
when nobody overrode anything"* — is answered by [§2.3](#23-the-opening-gate-v13). The value at open
is now `seededAtOpen` and pickup's chosen store is `chosenForPickup`; neither does double duty.
**§2.2's "No new opening move" bullet is narrowed**: `open` still seeds the plant, so map note 6 is
still satisfied without a new opening move — but `canAddItem` is no longer `true` in that same
response.

---

### 2.3 The opening gate (v1.3)

Added by [175](../../175-nothing-enters-an-unaddressed-order.md). **An order opens holding a plant it
cannot yet be trusted with, and refuses items until a human has supplied both halves of the header
that decides every price.**

```
canAddItem  =  status == "open"
            && header.customer != null
            && header.plantSource != "seededAtOpen"
```

**Why the plant is still bound at open.** The engine binds `PcHeader.Plant` once
(`PosTransaction.cs:883`) and an order with no plant is not a thing it can hold, so `open` keeps
seeding it from the agent's `entryStore` — map note 6 and [129](../../129-rebind-store-door.md)'s
whole premise are untouched. What changes is that the seeded value is now **labelled as unchosen**
rather than presented as settled. The engine's state and the console's claim were the same sentence
in v1.2 and they were not the same fact.

**`plantSource` — the four values.** Three of them mean *somebody chose this*; exactly one does not.

| Value | Set by | Gate |
|---|---|---|
| `seededAtOpen` | `open`, from `entryStore` | **shut** — nobody chose it |
| `derivedFromAddress` | `setAddress`, via the district's `tempStoreCode \|\| storeCode` | open |
| `operatorOverride` | `setStore` under `Delivery` — an explicit override of a derived plant | open |
| `chosenForPickup` | `setStore` under `PickInStore` | open |

**The gate is server-side, and it had to be.** 🚩 The engine's own
`PosDocumentType.IsCustomerRequired` looks like it already expresses ruling 1 and **does not**: it is
an *open-time* validation of `options.CustomerId` that throws `InvalidOperationException`
(`PosTransaction.cs:916`), not a per-add predicate, and the `CallCenterOrder` catalogue row sets it
`false` with a comment saying why — *"the CC customer rides a `LoyaltyCustomer` line +
`SetLoyaltyAsync`, not `options.CustomerId`; requiring one would brick `OpenAsync`"*
(`DocumentTypeCatalog.cs:735`). Flipping it `true` would make every web `open` throw. The gate is
therefore SIS.Api's, projected through `capabilities.canAddItem` and enforced by `addItem` itself,
for the same reason `submitBlockers` is the only thing that dims *Place order*: a console that
re-derives the rule is a second implementation that can disagree with the server on a live basket.

**Refusals** — `addItem` against a shut gate returns the first that applies:
`NO_CUSTOMER_ATTACHED` (existing, §7) then `STORE_NOT_CHOSEN` (new, §7).

**The store chip says *not chosen* through `submitBlockers`, never a client rule.** While
`plantSource == "seededAtOpen"`, `submitBlockers` carries `STORE_NOT_CHOSEN`. This keeps
`header-chips.ts`'s one-table discipline: the chip's attention state is read from the wire like every
other, and no client-side predicate duplicates the gate.

**Confirming the seeded store is a real act — and only under pickup.** An agent whose caller collects
from the store the agent is sitting in should not have to re-pick it, so `setStore` with the store
the order already holds is legal and **advances `plantSource` to `chosenForPickup`**. The plant does
not move, so [§5.1](#51-kind-storechange) raises no confirmation and nothing re-prices — the whole
effect is that a choice is now on the record. `capabilities.canConfirmSeededStore` is true exactly
when `deliveryType == "PickInStore" && plantSource == "seededAtOpen" && status == "open"`.

Under `Delivery` there is **no such shortcut**: the address is what chooses the store, so the only
way out of `seededAtOpen` is `setAddress`. Combined with
[§6.3](#63-the-attach-before-address-ordering-constraint) — the address book is unreachable before
`attachCustomer` — the delivery path enforces **caller first by construction**, not by a second rule.

**No verb but `addItem` is gated.** `attachCustomer`, `setAddress`, `setStore`, `setFulfilment`,
`setSlot`, `setDocumentSource` and `setOrderNote` are all how the gate gets opened; `abandon` and
`getState` always work. `submit` was already unreachable on an empty basket.

**A district that derives no store is a hard refusal.** Delivery's derivation reads
`tempStoreCode || storeCode` off the district ([132](../../132-header-capture-inventory.md)); a
district carrying **neither** cannot be delivered to at all. `setAddress` refuses it —
`NO_DELIVERY_STORE_FOR_DISTRICT` (§7) — rather than attaching an address that leaves the order
unfulfillable. The console keeps the row **visible and unpickable** saying why, because hiding it
makes the agent hunt for a district they can see on the caller's lips.

> 🚩 **The store is not stored on the address.** Owner ruling, 2026-07-28: the store code is never
> saved onto the customer's address record — it is resolved **while the order is being created**,
> from the district, at the moment the address is picked. This confirms the CC2 reading
> ([175's inventory §0.1](../../assets/175-cc2-inventory/CC2-INVENTORY.md)) and is why `plantSource`
> is a property of *the order*, not of the address: the same saved address can derive a different
> store next week, and the order records which one it actually got.

---

### 2.4 `paymentType` — the collection axis (v1.4)

Added by [155](../../155-payment-type-cod-or-online.md). It answers **how the money will be
collected**, and it is the last of `Cc2DocumentHeaderBuilder`'s header fields to reach this contract
(`Cc2DocumentHeaderBuilder.cs:36-38`).

🚩 **It is not a tender and no money moves on the console** — owner ruling, 2026-07-29: *"nothing
will be paid there, no tender."* The field is an **instruction to OMS**: `Online` tells OMS to send
the customer a payment-gateway link, which the customer completes elsewhere. The console never sees a
gateway, a card, an amount or a result. That is why it creates **no price-affecting power** and
leaves [map note 4](../../126-web-call-center.md) untouched — it is a routing flag in the same family
as `documentSource`, not a payment. It is also why it is a **plain header field with its own verb**
and not a `pendingConfirmation` kind: nothing is previewed, nothing re-prices, nothing can refuse.

**The agent's whole act is one spoken question** — *"Would you like to pay online, or pay once you
receive the order?"* — with no amount, no confirmation and no consequence to explain.

#### The value domain — three values, one reserved

| Wire | Column (`CallCenterSession.PaymentType`, → CLCN header) | Phase 1 |
|---|---|---|
| `"CashOnDelivery"` | `"C"` | **default at `open`** |
| `"Online"` | `"O"` | agent-selectable |
| `"Receivable"` | `"R"` | **reserved — no phase-1 path produces or accepts it** |

The wire spells the values out and the column stores `DocumentPaymentTypeConstants`' letters, exactly
as `deliveryType` does since [178](../../178-the-transaction-absorbs-the-sidecar.md) — the projection
maps, so the agent never reads a letter. ⚠ **`Receivable` is named now on purpose.** Modelling this
as a boolean, or freezing a two-value enum, makes the third value a **§9 major** the day the business
wants it; naming it costs nothing today and a client that never receives it is never wrong. Phase 1
servers must **refuse** `setPaymentType` with `Receivable` — reserved is not the same as accepted.

#### The rulings

- **Default is `CashOnDelivery`.** Owner, 2026-07-29 — WPF parity: CC1 sets
  `_order.CashOnDelivery = true` at construction (`NewOrderController.cs:50`) and CC2's view-model
  field initialiser does the same. 871 already lands the column defaulting to `"C"`.
- **It is an independent axis** — not derived from `deliveryType`, not from anything. All four
  combinations are legal: delivery+online, delivery+COD, pickup+online, pickup+COD.
  🚩 This *replaces* a live wrong value: `CallCenterSessionService.Submit.cs:196` currently derives
  `CashOnDelivery = isDelivery`, which fails **both ways** — a pick-in-store order is stamped
  online-paid, and a delivery caller who wants to pay online cannot be offered it. That derivation is
  deleted, not adjusted.
- **Flippable whenever `status == "open"`**, like `setFulfilment` and for a stronger reason: the flip
  moves no plant, touches no line, and re-prices nothing, so there is no lines-exist gate to argue
  about. `deliveryFee` is unaffected — its predicate
  (`subSourceCarriesFee && isDelivery && underThreshold`, `POSController.NewPos.cs:8951`) contains no
  payment term at all.
- **`canChangePaymentType == status == "open" && paymentTypeForcedReason == null`.** The verb refuses
  a forced order with `PAYMENT_TYPE_FORCED` (§7), so a client that ignores the capability gets a
  typed refusal rather than a wrong order — §2's advisory-but-authoritative rule, unchanged.

#### The forcing rule: carried, but empty in phase 1

🚩 **Nothing in phase 1 can force this field, and the map recorded otherwise.** 175 carried
*"P2E forces online payment"* onto this ticket as a **source** rule. Read at the enforcement sites, it
is a **kind** rule:

- CC2: `IsPaymentForced => DocumentType.SelectedType.ForcesOnlinePayment`
  (`MainCallCenter2ViewModel.cs:413-414`) — the **order-kind strategy**, `true` only on
  `P2eOrderStrategy`.
- CC1, the same shape from the other side: `OnlinePayment`'s setter opens
  `if (!IsCash && value) { … return; }` (`NewOrderController.cs:504-519`) — insurance and Wasfaty
  **refuse** online and re-assert COD. The one kind where the operator is free is the **cash** kind.
- `DocumentSourcePolicyService` — the service 175 named — forces **nothing** about payment. Its whole
  content is `SupportsPickInStore`: WSFD / P2E / DKSW are **delivery-only**. That is a fulfilment
  rule, and it belongs to [§2.2](#22-deliverytype--the-fulfilment-axis-v11) /
  [176](../../176-fulfilment-mode-drawn.md), not here.

Phase 1 is the cash kind only, so **`paymentTypeForcedReason` is `null` on every phase-1 order**.
The field ships anyway (owner ruling): a forcing rule that arrives later — a P2E-category
`documentSource` reaching the agent's `MyDocumentSources` list, or a kind entering scope — becomes a
**server data change**, not a §9 revision plus a client change. ⚠ `DocumentSourceCategory == "C"`
membership is **table data**, not code, so "can a P2E source land on a cash-kind order" cannot be
answered by reading the source; the server-side forcing table is the honest place for it.

> **v1.15** — the first forcing rule is the ORDER-KIND one this section found: a **Wasfaty / Nphies** order is
> cash on delivery, locked, with **`paymentTypeForcedReason: "orderType"`** ([§2.8a](#28a-ordertype--the-order-type-v115)).
> An ordinary order is still never forced.

⚠ **This makes the forced rendering an unreachable client path, and it must be named as such** —
177's lesson. The console still implements `canChangePaymentType: false` (chip settled,
non-interactive, carrying the reason phrase), because a capability the client ignores is precisely
the failure §2's rule exists to prevent; it is proved from a stubbed state in the drive, never from a
live server, and the drive says so.

#### Where it draws

**The chip row, settled and collapsed** — owner's pick, and CC2's own answer
(`ShowPaymentChip => !_isPaymentExpanded && !IsPaymentForced`; GAP_ANALYSIS item 9: *"collapse
Payment to chip when COD"*). It is the smallest act on the console and it has a real default, so it
reads as settled rather than outstanding. It carries **no `submitBlocker`**: the order always holds a
valid value, so there is nothing for submit to wait on.

🚩 **One console-wording rule, which never touches the wire.** Under `PickInStore`, a chip reading
*Cash on delivery* describes an order nobody delivers. The value's meaning is "not prepaid", so the
console words it per mode — *Cash on delivery* under `Delivery`, *Pay on collection* under
`PickInStore` — while `paymentType` stays `"CashOnDelivery"` on the wire and `"C"` in the column.
Wording follows the caller's experience; the value follows OMS.

---

### 2.5 `deliveryFee.waivedReason` — why the fee fell away (v1.5)

Added by [156](../../156-delivery-fee-shared-rule.md). **The rule itself is settled and shipped** —
`CallCenterDeliveryFeePolicy` (BackOffice 786 §2) is the one copy both hosts call, so §8.3's old flag
that the rule was WPF-resident is gone. What this revision adds is the *sentence the agent reads*.

```jsonc
"waivedReason": null | "ThresholdReached" | "PromotionalWindow" | "ConfiguredOverride"
```

**Non-null exactly when `waived` is `true`, and null otherwise** — including under `PickInStore`,
where `waived` is already `false` because a fee that never existed was not waived.

- `ThresholdReached` — the basket is at or above `thresholdGross`.
- `PromotionalWindow` — a free-delivery campaign is running.
- `ConfiguredOverride` — a per-document-type configured fee of zero. **Unreachable in phase 1** (it
  is WPF's P2E path and phase 1 is plain CLCN cash); typed now so it never has to be added later, the
  same posture `Receivable` took in [§2.4](#24-paymenttype--the-collection-axis-v14).

**Precedence is the policy's own order and is documented, not incidental**: the threshold is tested
before the window, so a basket that is both over the threshold *and* inside a campaign reports
`ThresholdReached`. Both are true; the client never has to arbitrate.

🚩 **Why a field and not a client comparison.** The console holds `gross` and `thresholdGross` and
could infer the reason by comparing them. It must not. That is the client recomputing a server rule
against §2.1's *engine truth, read and not computed*, and it is wrong the moment `ConfiguredOverride`
becomes reachable — a zero fee under the threshold would be reported as a promotion that is not
running. The server already knows which branch it took; it ships the branch.

**Unknown values degrade, never throw** (§9): a client that does not recognise a future category
falls back to saying the fee is waived without a reason — which is exactly what v1.4 says today.

**What the console does with it.** The waived state stops being a bare green word: it carries its
reason, and the *"free over …"* line — which today vanishes at the instant it would explain itself
(`ConsoleShell.tsx:546` gates it on `!waived`) — is what `ThresholdReached` replaces rather than
hides. Under `PickInStore` the whole fee region is **absent, not zero**: `amount: 0` with a live
`thresholdGross` would otherwise draw *Delivery SAR 0.00* and a free-delivery promise on a collection
order. That display rule needs no wire change and belongs to
[176](../../176-fulfilment-mode-drawn.md), which draws the mode axis.

---

### 2.6 What the flip does to the screen (v1.8)

Added by [176](../../176-fulfilment-mode-drawn.md), which **drew** the axis §2.2 froze. §2.2 settled
what the server does on a flip; this settles what the agent sees, and adds the two fields the drawing
could not do without. Everything else here is a **rendering rule with no wire change** — recorded on
the contract because both tracks' fixtures assert it.

| Region | Under `Delivery` | Under `PickInStore` |
|---|---|---|
| Chip row | `fulfilment` · `store` · `slot` · `source` · `reference` · `payment` | the same row **minus `slot`** |
| Customer rail, 2nd block | *Address* | *Collecting from* — same place, same pixels |
| Receipt | delivery line + threshold sentence | **no delivery region at all** |
| Payment chip word | *Cash on delivery* | *Pay on collection* — the wire value is unchanged |

- **The mode chip is FIRST and always settled.** The order always holds a mode, so it is never
  *unset*; and everything to its right is a consequence of it — two of them (the slot, the delivery
  fee) stop existing when it flips.
- 🚩 **Absent, not zero; absent, not disabled.** The slot chip and the whole delivery region are
  **removed** under collection rather than emptied. Capture 09's pickup state is
  `{ amount: 0, waived: false, thresholdGross: 100 }`, which drawn literally is *`Delivery SAR 0.00`*
  plus *"free over SAR 100"* on an order nobody is delivering. The block still ships on the wire so
  the flip back re-quotes instantly.
- 🚩 **The rail's two blocks are one block.** *Address* and *Collecting from* occupy the same pixels,
  so a flip moves no furniture — 135's one winning property, and the reason the mode is a chip rather
  than a region of its own. Measured, not asserted: `tools/fulfilment-176-drive.mjs` reads both blocks'
  offsets and fails if they differ.
- **The store chip drops its *(derived)* parenthetical under collection.** Capture 09 keeps
  `plantSource: derivedFromAddress` across a flip whose response also carries `address: null`, so the
  word would point at something the console cannot show.
- **A shut capability is not a control, and it says why.** The chip stays — the order still HAS a
  mode — and loses its handler; `capabilityReasons` supplies the sentence. An unrecognised code
  degrades to a general phrase, never to silence and never to a guess.
- ⚠ **A collection order has no collection time, and the console says nothing about it.** Owner
  ruling, 2026-07-29: where the slot chip was, nothing is drawn. `RequiresSlot` is delivery-only and
  neither WPF nor this contract can answer *"when can I collect?"* — that gap belongs to whoever owns
  the pickup call script ([154](../../154-fulfilment-mode-and-store-choice.md)), and inventing an
  answer here would be this map promising something no system behind it can keep.

---

### 2.7 The redeemed coupon (v1.10)

`applyCoupon` shipped in v1.0 and the server built it end-to-end. What it never had was a
**projection**: the only coupon-aware line in the whole `SessionState` builder is the one that
*hides* the coupon.

```csharp
// CallCenterSessionStateProjection.cs:195-201
// Coupon voucher lines carry no sellable material and their money is already flattened onto
// the product line's PromotionCouponDiscount - the same reason the CLCN builder drops them.
// Showing one would have the agent read a second line for one discount.
```

That exclusion is **right** and stays. What was wrong is that nothing replaced it, so an applied
coupon moved the totals and named itself nowhere: its discount reaches the client as an
`AppliedBonusBuy` in `firedPromotions` and `lines[].promotions[]`, which carries **no coupon
attribution at all** (`AppliedBonusBuy` has nine fields and none of them is a coupon), and is
therefore indistinguishable from an automatic promotion. The agent's only way to discover that a
coupon was on the order was to apply it again and read `COUPON_ALREADY_APPLIED`.

#### `header.coupons` - an array, not a field

The engine holds a list (`PosTransaction._coupons`) and the server's duplicate check is per-code
(`Verbs.cs:273-275`), so a second, *different* coupon is accepted today. A single-valued field would
have been the contract asserting a one-coupon rule the engine does not enforce.

`amount` is the coupon-attributed slice - `TransactionLine.PromotionCouponDiscount` summed over the
lines carrying the code, negative like every other discount. It needs **no engine change and no new
read**: `CallCenterProjectionInput.Lines` already carries the live `TransactionLine`s, and
`PromotionCouponCode` / `PromotionCouponDiscount` are already on them.

**Where it draws is a ruling, not a detail** (owner, 2026-07-29): a **chip in the header row**, not a
row in the live receipt. So the amount appears inside the chip's own modal and the receipt goes on
reporting the engine's totals unchanged - which is also what keeps a coupon from reading as a fourth
near-miss class beside [138](../../138-near-miss-guidance-design.md)'s cards.

#### `removeCoupon` - reverse first, void only if the reverse landed

The engine *can* take a coupon off: `VoidLineAsync` on the `COUP` line drops the bonus buy correctly
(issue 581 fixed the soft-deleted line re-qualifying its own offer). But `CollectReversalContexts()`
is called from **`VoidTransactionAsync` only** - so a bare line-void would drop the discount and
leave the customer's coupon spent.

> **The correct ordering is already built and already defended**, for the till, by issue 211:

```csharp
// PosCouponReverser.cs:15-27
//   1. Deleting a coupon LINE mid-sale - reverse FIRST, and only continue to VoidLineAsync when
//      the reverse landed; block the delete otherwise. The invariant the whole slice defends:
//      never a line whose code stays burned, never a released code whose line the customer
//      still pays for.
// ... a transport fault (Unavailable) is a REFUSAL here, not a pass.
```

`removeCoupon` composes that with the web's own in-process seam (the same `ICouponService` that
`CouponServiceCallCenterCouponRedeemer` already reaches, rather than the till's `OmsHttpService`
hop). Three consequences the console must draw:

1. **`COUPON_REVERSAL_REFUSED` means NOTHING CHANGED.** The reverse runs before the void, so a
   refusal leaves the order untouched and the coupon still on it - the opposite of what a failed
   remove normally means. An agent told *"could not remove"* would reasonably tell the caller the
   discount had gone.
2. **The escape hatch is `abandon`**, which reverses properly, and the console says so.
3. `NothingToReverse` (a blank `serverTransactionId`) is a **success**: there is no burn to release.
   Unreachable on this door - `applyCoupon` always redeems first - and named so nobody adds a
   refusal for it.

#### `canApplyCoupon` is `canAddItem`'s predicate

Not symmetry. `applyCoupon` redeems **before** it adds, and the redemption is written to the coupon
service's ledger with `storeCode: scope.Plant` (`Verbs.cs:287-294`). [129](../../129-rebind-store-door.md)
ruled a plant rebind a *documented non-event* for coupons - true of the ORDER (the `"C"` re-price
keeps the line; the sticky `C000` origin keeps the template matching) and **false of the ledger row**,
which does not move. Redeeming against a store [175](../../175-nothing-enters-an-unaddressed-order.md)
has labelled `seededAtOpen` therefore burns a real coupon against a store the order will not ship
from. Gating on `canAddItem`'s predicate closes it, and makes the caller - whose id the redeemer also
sends - always known.

A shut gate is **not** a shut chip: the order may hold a coupon the agent has to read out on a call
where a new one may not be applied. `capabilityReasons.canApplyCoupon` carries why.

#### `prereq.kind: "coupon"` - the offer no basket change can reach

> **Capture 02 already contains this hole.** Its near-miss is:

```jsonc
{ "description": "T173 COUPON-GATED BBY", "progress": { "have": 0, "need": 1 },
  "prereq": { "kind": "material", "materialNumber": "COUPT173", "eligibleCount": 1 } }
```

`COUPT173` is a **coupon SKU** - the campaign material `AddCouponAsync` scans. Drawn as an ordinary
material prerequisite it becomes *add 1 more* with ticket 172's one-click add behind it. And
prerequisite matching has **no line-type filter**: `BonusBuySession.Prepare` enumerates
`pricingItems.Where(i => !i.IsDeleted)`, and `PcItem.IsCoupon` is read only by
`BbyProcess.SetCouponAttribution` and the stacking carve-out. So a plain `addItem("COUPT173")`
qualifies the same bonus buy a redeemed coupon does, while burning nothing at the coupon service -
**the discount is given away free**.

Recorded fairly: it may instead be **refused**, because a zero-priced coupon SKU trips the no-price
scan back-out - the very thing `AddCouponAsync` sidesteps by forcing a manual-condition line
(`PosTransaction.cs:4532-4537`). Which of the two happens depends on whether the campaign SKU carries
a price. Both are wrong, and neither is something the console should be offering.

A client cannot tell a coupon SKU from any other material - that is server knowledge - so the kind
comes down the wire. Such an offer is **stated, never offered as an add**: it is not `actionable`
(no basket change reaches it) and not `unavailable` (it is real, and the caller may hold the coupon),
it does not count toward the top bar's *offers within reach*, and it is answered at the coupon chip.

### 2.8a `orderType` — the order type (v1.15)

**v1.15, additive** ([1006](../../1006-wasfaty-and-nphies-orders-from-the-call-center-console-spec.md)
D3, D10, default A; server half BackOffice [4485](C:\Work\DMSCO\BackOffice\.issues\4485-the-call-center-order-type-is-a-session-fact.md)).
The agent picks what kind of order the call is: the ordinary phone order, a **Wasfaty** prescription or an
**Nphies** insurance approval. The type is a **session fact** on the sidecar, like the store and the source,
and is read back on every resume.

| `orderType` | OMS document (4488 mints it) |
|---|---|
| `Ordinary` | the seat's own default — `CLCN` for the call center |
| `Wasfaty` | `WSFD` |
| `Nphies` | `NPHS` |

- **`capabilities.orderTypes`** — the types `setOrderType` accepts on this seat: `Ordinary` always;
  `Wasfaty` / `Nphies` only while the OMS `SdDocumentType` list holds `WSFD` / `NPHS` (the list CC2's
  `DocumentTypeSelectorVM` filters by). A Mini POS seat is offered `Ordinary` alone. The picker offers
  exactly this list. Per order: the order's **current** type is always in it (an OMS list that cannot be
  read never drops it), and an order linked to a **Tamara** request (`TMRA`, which settles online) is
  offered no prescription type — `setOrderType` refuses one there `ORDER_TYPE_NOT_OFFERED`; unlinking
  offers them again. In the other direction, `linkRequest` of a Tamara request on a Wasfaty / Nphies order
  is refused **`PAYMENT_TYPE_FORCED`** (409, `detail.reason = "orderType"`) before anything changes.
- **`setOrderType { orderType }`** — allowed at any time while the order is open, through the same
  `requestId` ledger as every verb. A type outside `capabilities.orderTypes` is **`ORDER_TYPE_NOT_OFFERED`**
  (409) and nothing changes.
  - **To Wasfaty / Nphies:** every coupon comes off the way `removeCoupon` takes one off — released at
    the coupon service **first**, voided only once that landed (§2.7); then the promotions are switched
    off on the open engine transaction. The lines **stay** and are repriced at the shelf. A coupon the
    service will not release answers `COUPON_REVERSAL_REFUSED` and **the type does not change**.
  - **Back to Ordinary:** promotions are switched on again and fire as before. Coupons are **not**
    re-added.
- **The response** is `{ state, removed }`, where `removed = { coupons: [<code as the agent typed it>],
  promotions: <how many fired promotions came off> }` — the console's one-line notice. `removed` is empty
  on the way back to `Ordinary` and on a `replayed` answer.
- **No coupon on a prescription type:** `canApplyCoupon` is false with
  `capabilityReasons.canApplyCoupon = "ORDER_TYPE"`, and `applyCoupon` refuses `COUPON_REJECTED` **before**
  it redeems, so no code is burnt on an order that could never hold it.
- **`setPrescription { patientId, reference }`** (4486, D4) — the patient's ID and the reference (the
  Wasfaty eRx number, the Nphies PreAuthRef), both required, set together, answering `SessionState` and
  projected as **`header.prescription { patientId, reference }`** (`null` until set). Refused
  **`PATIENT_ID_INVALID`** (400) unless the ID is exactly 10 ASCII digits after trimming, then
  **`REFERENCE_REQUIRED`** (400) when the reference is blank after trimming (or over 50 characters); nothing
  changes. The reference is trimmed and otherwise kept as typed. Accepted on **every** type, so a switch
  keeps it (D10); only Wasfaty / Nphies block on it or send it.
- **Submit blocker `MISSING_PRESCRIPTION`** (the spec's "`prescription` blocker", spelled like its siblings)
  — carried while the type is Wasfaty or Nphies and either field is missing; never on `Ordinary`. The
  submit refuses `SUBMIT_REFUSED` with `field: "prescription"` on the same predicate.
- **The type rules** (4487, D6 / D8 / D9 / default D) — re-derived by `setOrderType`, and read on every
  resume:
  - **Payment (D6):** Wasfaty / Nphies are `paymentType: CashOnDelivery`, locked —
    **`paymentTypeForcedReason: "orderType"`**, `canChangePaymentType: false` with
    `capabilityReasons.canChangePaymentType = "PAYMENT_TYPE_FORCED"`, and `setPaymentType` refuses
    **`PAYMENT_TYPE_FORCED`** (409, `detail.reason = "orderType"`). Back to `Ordinary` the payment is free
    again; it stays `CashOnDelivery` until the agent changes it.
  - **Fee (D9):** none. `totals.deliveryFee.amount` is `0` with `waived: false` (absent, not forgiven), and
    the submit books none. Back to `Ordinary` the fee is quoted again.
  - **Store, delivery only (D8, default D):** `Ordinary` and `Wasfaty` route to the address's regular store
    (`tempStoreCode || storeCode`); **`Nphies` to `tempStoreCode || insuranceStoreCode`**. A switch to or
    from `Nphies` on a delivery with an address re-derives the store through the same rebind as `setAddress`
    (`plantSource: derivedFromAddress`; a basket with lines answers `pendingConfirmation: storeChange` and
    the type changes only on the confirm, so `setOrderType` now takes `confirmToken?`). `setAddress` and the
    flip back to `Delivery` derive by the type too. A district with no insurance store is
    **`NO_INSURANCE_STORE_FOR_DISTRICT`** (409, `detail.districtCode`) on an Nphies delivery — never the
    regular store — raised by `setAddress`, `setOrderType`, and `setFulfilment`'s flip back to `Delivery`
    when the retained address's district has none (the order stays pick-in-store). Pick-in-store is
    unchanged: the agent's store, whatever the type.
- **The submit** (4488, D2 / D3 / D5, defaults B and C) mints the type's document: `Wasfaty` → `WSFD`,
  `Nphies` → `NPHS`, `Ordinary` the seat's own (`CLCN`) exactly as before. A Wasfaty / Nphies order sends the
  prescription — `PatientId` and `CustomerNationalId` = `patientId`, `ApprovalNumber` = `reference` — and no
  insurer-share payment condition; an `Ordinary` order that still holds a prescription sends none of it. OMS's
  post has no `OrderSource` field: CC2's source (`CallCenterWasfaty` / `CallCenter`) reaches OMS only as this
  document type. `NO_LINES` is not a blocker on these types: an order with no items may be submitted (D2).
  `header.documentType` stays the engine's own id (§2). The once-only key `(OrderNo, DocumentType)` is unchanged.
  - **Duplicate prescription (D5):** before minting, the submit reads OMS's active-prescription check (as CC1's
    `CheckActivePrescription` does). A hit is a warning, not a refusal: `outcome: "pendingConfirmation"` with
    the unchanged state carrying **`pendingConfirmation.kind: "activePrescription"`**
    ([§5.3](#53-kind-activeprescription)). The same submit with its `confirmToken` mints.

---

## 3. Promotion guidance

### 3.1 Two surfaces, one pass

`firedPromotions` and `nearMisses` both come from a single `BuildSimulationResult` projection of the
**live** transaction — no re-price ([130](../../130-potential-bby-prerequisites.md)). Modelled on
`AvailableOffer` / `AvailablePrereq`, not raw `PotentialBonusBuy`. Sorted **ready-first**.

**v1.14, additive — the offer's own facts on each near-miss**
([995](../../995-the-agent-reads-an-offer-the-way-the-caller-hears-it-spec.md) C1/C2, client
[996](../../996-the-offer-card-and-the-applied-card-say-the-offer-plainly.md)). Server half: BackOffice
[859](C:\Work\DMSCO\BackOffice\.issues\859-near-miss-offer-id-is-blank.md) (C1) and
[4458](C:\Work\DMSCO\BackOffice\.issues\4458-near-miss-offers-carry-their-definition-units-end-date-and-audience.md)
(C2) — **built** (BackOffice pricing2 610d7354a, `CallCenterContract.Version` 1.14).

```jsonc
{
  "offerId": "OMS000004571",        // C1: OfferId when set, otherwise the BbyNumber — never blank (§10, 1.14).
                                    //     The BbyNumber itself is NOT on the wire: offerId is the one address
  "progress": {
    "have": 0, "need": 1,           // unchanged: PREREQUISITES met — the guidance strip still reads them
    "unitsHave": 1, "unitsNeed": 3  // C2: the driving prerequisite's found / required QUANTITY; null for a
  },                                //     value threshold. Engine facts: they project even when the record read fails
  "definition": {                   // C2: null when the bonus-buy record could not be read
    "buyQty": 3, "buyUom": "EA",    // the single quantity prerequisite; null with several, or with a value threshold
    "getQty": 1, "getSameItem": true, // the FIRST get-side condition's scale (null on a document discount);
                                    //   whether its materials are the buy prerequisite's
    "discountType": "percent",      // percent | amount | price; free goods (N) read as percent 100;
                                    //   null (with discountValue null) for a type the server does not name
    "discountValue": 100,           // a percentage for percent; an amount for amount / price. Never a saving.
    "getItems": [                   // 4462: EVERY get-side condition, in condition order ([] on a failed read)
      { "itemNumber": "509366",     //   the condition's material when it names exactly one, else null
        "description": "…",         //   its catalogue name, or null
        "qty": 1, "uom": "EA",      //   the condition's scale; qty null when it carries none
        "discountType": "percent", "discountValue": 100,
        "have": 1 }                 //   what the order's LIVE lines hold of it (0 without an item number)
    ],
    "getAll": false                 // 4462: AND-linked over more than one condition — every get item must be on the
                                    //   order (a bundle: 50% off A and 50% off B, bought together)
  },
  "endsOn": "2026-12-03",           // C2: BbyHeader.ValidTo, yyyy-MM-dd — a calendar date, no time, no zone; or null
  "audience": {                     // C2: or null on a failed read
    "channelOnly": true,            // the offer has an origin filter AND EVERY code in it matches this seat
                                    //   (C on C000 is true; C,S also runs in the stores, so it is false)
    "tiers": ["P", "G", "S"],       // LoyTiers, split; [] ⇒ every caller
    "callerQualifies": true         // the order's tier is in `tiers` (the engine's own tier gate); true when `tiers` is empty
  }
}
```

Rules: every new field is optional, and a client ignores what it does not know (§9). The card's
headline is built from `definition`, never from `description` (995 D2); progress is units; the badges
are these server facts and never client rules (D4). A failed bonus-buy read leaves `definition`,
`endsOn` and `audience` null and the near-miss still projected; the units do not wait on that read.
**No money**: nothing here is a saving or a price (574 US26 holds on the card; see the 1.14 amendment
for the sheet). Still **no `wouldSave`**.

### 3.2 `skipReason`

When a candidate offer was not evaluated, it still appears with a **typed** category so the console
can say why rather than silently omitting it:

`ORIGIN_FILTERED` · `PLANT_FILTERED` · `VALIDITY_WINDOW` · `CUSTOMER_SEGMENT` · `NOT_DISCOVERED`

`NOT_DISCOVERED` is 130's headline blocker made visible: BBY lookup keys on the condition-side
access tables only, so a basket holding only the *buy*-side item never loads the promotion at all.
Until 787-C, the honest wire answer is this category — which is exactly what lets 128's
origin change ship without blocking this contract.

### 3.3 `resolvePrereq` — the on-demand half

```
GET CallCenterWeb/ResolvePrereq?transactionId=…&offerId=BBY-5510
→ {
    "offerId": "BBY-5510",
    "prereq": { "kind": "grouping", "groupingId": "G-8812" },
    "items": [
      { "itemNumber": "200145", "description": "…", "description2": "…",
        "estimatePriceExVat": 9.13, "atp": 12 }
    ],
    "truncated": false,
    "topN": 25
  }
```

- **ATP-filtered at the order's plant, server-side**, and ranked. Rows with no availability are not
  returned. `atp: null` where the stock read degraded — never a non-200.
- A grouping is **a set, not an item.** Both BackOffice builders currently collapse eligible
  materials to `[0]` (a live WPF defect, 130); this contract requires the full set. `eligibleCount`
  on the near-miss and `items[]` here are the same population.
- **Not on `Bby/*`.** 134 ruled the console touches no Bonus-Buy-Inquiry-gated route; this read
  lives on the call-center door and reuses `Bby/GroupingMembers`' logic server-side.
- **Never inline.** Resolving every near-miss on every add would pay a grouping expansion plus a
  stock read per keystroke to populate cards the agent mostly never opens.
- Its get-side twin is [§3.7](#37-resolvereward--one-reward-arms-products-v112) `resolveReward`,
  under the same rules.

### 3.4 `priceCheck` — what an item costs, without adding it

**v1.6, additive** ([157](../../157-price-check.md)). *"How much is X?"* is asked on every call and
answered before X is in the basket. It lives in §3 because its second half is the same guidance
projection, over the same `skipReason` vocabulary, as the rest of this section.

```
GET CallCenterWeb/PriceCheck?transactionId=…&itemNumber=100001
→ {
    "contractVersion": "1.6",
    "itemNumber": "100001",
    "description": "…", "description2": "…",
    "uom": "EA",
    "plant": "1101", "plantName": "Al Malqa",
    "pricedAt": "2026-07-29T11:02:14Z",
    "unitPrice": { "net": 12.00, "gross": 13.80 },     // ENGINE money, qty 1 — §2.1's rules apply
    "conditions": [
      { "type": "ZVKP", "description": "Store price", "value": 12.00, "isStatistical": false },
      { "type": "MWST", "description": "VAT 15%",     "value": 1.80,  "isStatistical": false }
    ],
    "offers": [
      { "offerId": "BBY-4471", "description": "70% 2nd PCS",
        "isReady": false, "progress": { "have": 0, "need": 2 }, "skipReason": null }
    ],
    "offersComplete": false                            // false while 787-C is outstanding
  }
```

**The eight rules.**

1. **It is engine money, and it is the point.** The number comes from a real pricing run at the
   **order's own plant, origin, customer and loyalty**, VAT-inclusive. It is therefore §2.1 money:
   the console renders `gross` in a money column with `SAR`, exactly like a basket line — and
   **`unitPrice.gross` must equal the basket line's `unitPrice.gross`** for the same item under the
   same header. That equality is the whole ticket.
2. **It is not the search row's estimate, and must never silently become it.** `ItemSearchResult`'s
   `estimatePriceExVat` reads **~13% under** what the caller pays
   ([131](../../131-item-search-endpoint.md)); a price check exists to be **read out loud**, with no
   basket line beside it to correct it. A pricing failure is a typed refusal (rule 7), never a
   fallback to the estimate. The two numbers coexist on one screen and never swap places
   ([168](../../168-search-in-arabic-no-estimate-as-money.md)'s spatial rule is untouched — the `≈`
   estimate keeps its meta-line home on every row, and engine truth appears only in the expanded
   panel).
3. **The client sends `transactionId` and `itemNumber`. Nothing else.** No quantity, no plant, no
   sales org, no material attribute, no condition. Map note 3 is enforced by the request having no
   other field. The server composes the whole pricing request from the order's own header.
4. **Always one unit.** Owner ruling. *"How much is X"* is a unit question; quantity-scaled
   conditions and tier offers that only bite higher up are deliberately invisible rather than paying
   a second control on a panel opened mid-call.
5. **The gate is `canAddItem`'s predicate** — caller attached **and** a store somebody chose
   ([§2.3](#23-the-opening-gate-v13)) — projected as `capabilities.canPriceCheck` and enforced with
   the same `NO_CUSTOMER_ATTACHED` / `STORE_NOT_CHOSEN` 409s. Quoting at a seeded store nobody chose
   is [797](C:\Work\DMSCO\BackOffice\.issues\797-resume-drops-pcheader-plant.md)'s silent wrong
   price, said out loud. A useful consequence: the customer is always attached, so **loyalty is
   always known** and the quote is never accidentally a non-member price.
6. **The offers half carries the definition, never a figure.** Same promise language as
   [138](../../138-near-miss-guidance-design.md): the discount *definition* (`20% off`, `3rd free`),
   `progress`, `isReady`. **No `wouldSave`, and no figure formatted as money anywhere in the offers
   region** — 135 amendment 1 as 138 restated it. The region holds no engine money at all, so it can
   guarantee that absolutely.
7. **`offersComplete` is 130's blindness, made visible.** A one-item pricing run of a *"buy X get Y"*
   whose X is the priced item never loads the promotion at all — BBY lookup keys on the
   condition-side access tables ([130](../../130-potential-bby-prerequisites.md)). So the field is
   `false` until [787](C:\Work\DMSCO\BackOffice\.issues\787-web-cc-promotion-guidance-engine.md)-C
   lands, and the panel says *offers were not fully checked* rather than letting silence read as
   *no offer exists*. It flips to `true` with **no client change**. Per-offer `skipReason` reuses
   [§3.2](#32-skipreason)'s five categories unchanged.
8. **It takes no claim.** Like `getState`, this is a pure read: the engine prices it in a throwaway
   context that is never persisted, so a price check **cannot collide with the agent's own basket**
   and never queues behind the 15-second lease ([§6.1](#61-the-claim)). It is the only read on this
   contract with that property, and it is why *"how much is that?"* never pauses order entry.

**No new error codes.** §7's `ITEM_NOT_FOUND`, `ITEM_NOT_SELLABLE`, `NO_PRICE_AT_PLANT`,
`NO_CUSTOMER_ATTACHED` and `STORE_NOT_CHOSEN` already say everything this read can refuse.

**Not here:** availability. The search row already carries `atp` at the order's plant (131, folded in
server-side), and stock at *other* stores is [§3.5](#35-stockelsewhere--who-else-has-it-read-only) —
which shares this surface but not this shape, and is a **separate call** for the reason given there.

### 3.5 `stockElsewhere` — who else has it (read-only)

**v1.7, additive** ([158](../../158-stock-in-other-stores.md)). When the order's store cannot supply
an item, the agent needs to know who can. Same panel as [§3.4](#34-pricecheck--what-an-item-costs-without-adding-it),
same gate, **separate call**.

```
GET CallCenterWeb/StockElsewhere?transactionId=…&itemNumber=100001
→ {
    "contractVersion": "1.7",
    "itemNumber": "100001",
    "originPlant": "1101",
    "distanceKnown": true,          // false ⇒ every distanceKm is null and the order is by code
    "available": true,              // false ⇒ the stock hop did not answer; stores is [] and means UNKNOWN
    "stores": [
      { "plant": "1204", "city": "Riyadh", "areaName": "North Riyadh",
        "address": "…", "atp": 6, "distanceKm": 4.2 }
    ],
    "withStock": 23,                // honest total with atp > 0 before the cap
    "truncated": true               // withStock > stores.length
  }
```

**The seven rules.**

1. **It is read-only, and that is a ruling, not an omission.** No control in this block moves the
   order. A store change is the **order's** act, not an item's: [129](../../129-rebind-store-door.md)'s
   door re-prices every line, re-freezes every ATP and refuses atomically — a blast radius that
   cannot live inside a per-item disclosure. The list is also ranked *from* the order's plant, so a
   one-click rebind would invalidate the list it was clicked from. The store still moves through
   `setStore` and [§5.1](#51-kind-storechange)'s confirm, and the panel may name that path in words.
   The WPF till agrees by construction: the only action on its equivalent grid sends the customer an
   SMS map link, never a move.
2. **One availability number, and it is ATP.** `atp` here is the *same definition* as
   `ItemSearchResult.atp` — `UnrestrictedPos − active orders (11 days)`, one formula, one source
   ([research §4](../158-stock-elsewhere/RESEARCH.md)). The till's grid shows on-hand **and** ATP in
   adjacent columns; this contract carries only ATP, because two availability numbers read down a
   phone is how the larger one gets promised.
3. **Only stores that can supply, nearest first, capped.** Rows with `atp <= 0` are dropped
   server-side and the order's **own** plant is excluded — its number is already on the search row
   (131) and one number belongs in one place. The cap is 10 with `withStock` + `truncated`
   ([131](../../131-item-search-endpoint.md)'s shape): the till's 200-row grid is a mouse artifact,
   not a phone conversation.
4. **Unknown distance is a value, never a missing store.** `distanceKm: null` when the origin plant
   or the row has no coordinate — and `distanceKnown: false` when it is the *origin*, in which case
   every row is null and the list is ordered by store code, honestly unranked. It must never be a
   plausible ranking measured from `(0,0)`; the estate already refuses that exact fiction by name
   (`NearestStoreFinder.cs:65-70`, `NearestStoreService.cs:81-85`). A store is never omitted for
   want of a coordinate.
5. **`available: false` means unknown, not empty.** The read is a **remote HTTP hop out of SIS.Api**
   — the only one on this contract — so it degrades exactly as
   [§2.1](#21-field-rules)'s `atp` does and as `CallCenterAtpAnnotator` already does: race a
   timeout, never throw, never a non-200. The console must render *we could not check* differently
   from *nobody has it*, per [135](../../135-agent-console-prototype.md)'s three-way ATP rule.
6. **Separate from `priceCheck` on purpose.** The price is a lock-free engine run in SIS.Api's own
   process; this is somebody else's service over the network. Different failure modes, different
   budgets, and a stock outage must not cost the agent the price they asked for. They render in one
   panel and fail independently.
7. **Gate and identity.** `capabilities.canPriceCheck` gates both — same panel, same predicate
   (caller attached **and** a store somebody chose, [§2.3](#23-the-opening-gate-v13)), and the
   ranking *needs* a chosen plant to rank from, so the gate is a prerequisite rather than a
   coincidence. A store is named by `plant` + `city` + `areaName`, all of which the underlying row
   already carries — no join, and 137 left `StoreDetails` off the door.

**No new error codes, no new capability.** §7's `ITEM_NOT_FOUND`, `NO_CUSTOMER_ATTACHED` and
`STORE_NOT_CHOSEN` already say everything this read can refuse; a stock outage is rule 5, not an
error.

**Not here:** the SMS referral. The till can text the customer a map link to the chosen pharmacy;
that is a new outbound-messaging power with its own consent design and is out of phase 1.

### 3.6 `getShortfall` — qualified, and waiting for a reward product (v1.12)

> **Proposed** ([412](../../412-a-qualified-promotion-names-the-reward-it-is-waiting-for-spec.md)
> W2/W3). The server half is BackOffice ask **BO-1, not yet filed**; the console builds against a
> stub of exactly this shape and never a field beyond it.
>
> **Partly served since 2026-11-28 (walk 1010):** `getShortfall: true` with `isReady: false` on the basket's
> near-misses and the price check's, from the engine's `ConditionShort` (063). `rewardLink`, `rewards` and
> `couponsSpent` are **not** sent yet, and `ResolveReward` is not built: the console draws a shortfall
> without arms as the ordinary offer card, whose add plan counts the free unit (W11's degraded card had
> no way forward).

A bonus buy can meet its whole buy side and still give nothing, because its get side finds no
reward product in the basket (`ConditionShort`, analysis code 063). Only **Material** (`M`) and
**Grouping** (`G`) condition targets can fall short — an All-Prerequisites or Document reward lands on
lines already present. Staging session `06GFECB9F1MGCPEWTB1SGBNWC2` is the evidence: coupon `SS222`
redeemed, its voucher `COUP01` met the buy side of bonus buy `000100000803`, and the two reward arms
(20% off `500061` OR 10.00 off `500062`) had nothing to land on in a basket holding only `208730`.

Four **optional** fields on each near-miss:

```ts
getShortfall?: boolean                  // absent ⇒ not a shortfall; v1.11 behaviour
rewardLink?: 'any' | 'each'             // get-side link category: O ⇒ any, A ⇒ each
rewards?: Array<{
  armId: string                         // the get-side condition's identity
  kind: 'material' | 'grouping'
  materialNumber?: string               // kind material
  groupingId?: string                   // kind grouping
  eligibleCount?: number                // grouping population, same rule as a prerequisite's
  have: number                          // reward units of this arm already in the basket
  need: number                          // units the arm needs to form (≥ 1)
  discount?: NearMissDiscount | null    // this arm's own definition, through the 161 rule
}>
couponsSpent?: string[]                 // typed codes of this order's coupons whose voucher met the buy side
```

- `rewards` is present **only** when `getShortfall` is true. `couponsSpent` is resolved server-side
  from the session's coupon ledger — the client cannot tell which bonus buy a coupon gates.
- 🚩 **`isReady` is `false` for a shortfall.** The engine-side *ready* predicate excludes a get-side
  shortfall, so *ready* means only *qualified but out-ranked by a better offer*. v1.11 projected the
  shortfall as `isReady: true`, which the console drew as *already counted* — or, when the driving
  prerequisite was a coupon, as *needs a coupon* about a coupon just applied. This also corrects the
  WPF Check-Offer READY chip, which reads the same predicate.
- **The console's precedence:** `skipReason` ⇒ unavailable → `getShortfall` ⇒ shortfall → an
  **unmet** coupon prerequisite ⇒ needs a coupon → `isReady` ⇒ counted → otherwise actionable. A
  shortfall ranks above every other card and counts toward *offers within reach*.
- **Degradation (§9):** absent `getShortfall` ⇒ today's classification, with **one deliberate
  exception**: a coupon prerequisite that is already **met** is never *needs a coupon* and never
  actionable (whose add would be the campaign voucher, §2.7). It reads as *already counted*. Against a
  v1.11 server that is staging's 803 itself (`isReady: true`, coupon 1/1, no flag), so an old server
  still gets a false sentence; it is the one the server fix (BO-1) removes. Absent `rewards` on a
  shortfall ⇒ the card says *qualified, waiting for a reward product* with no arm rows and no add.
  Absent `rewardLink` ⇒ no link header. An unknown arm `kind` ⇒ the row names nothing it cannot say and
  offers no add.

The on-demand resolution of an arm's products is a separate read, §3.7.

### 3.7 `resolveReward` — one reward arm's products (v1.12)

> **Proposed** ([412](../../412-a-qualified-promotion-names-the-reward-it-is-waiting-for-spec.md) W5,
> drawn by [415](../../415-one-click-on-a-reward-product-adds-it-and-the-card-gives-way-to-the-fired-promotion.md)).
> The server half is BackOffice ask **BO-2, not yet filed**; the console builds against a stub of
> exactly this shape.

```
GET CallCenterWeb/ResolveReward?transactionId=…&offerId=000100000803&armId=2
→ {
    "offerId": "000100000803",
    "armId": "2",
    "reward": { "armId": "2", "kind": "material", "materialNumber": "500062",
                "have": 0, "need": 1, "discount": { "discountType": "R", "value": 10 } },
    "items": [
      { "itemNumber": "500062", "description": "…", "description2": "…",
        "estimatePriceExVat": 26.09, "atp": 14 }
    ],
    "truncated": false,
    "topN": 3
  }
```

- **`resolvePrereq`'s shape and rules, on the get side.** `armId` and a `reward` descriptor (the
  near-miss's own `rewards[]` entry) take the place of `prereq`; `items` are the **same rows** as
  §3.3's. On demand only, never inline. **Stock-filtered at the order's plant**, ranked, capped at the
  server's `topN`; `atp: null` on a degraded stock read, never a non-200. A grouping arm resolves its
  full set, as §3.3 requires of a grouping prerequisite.
- **Not on `Bby/*`** — the call-center door only, like §3.3. It reuses the prerequisite resolver's core
  (grouping expansion, plant stock filter, rank, cap) over a get-side condition's materials.
- **Refusals:** exactly the codes `resolvePrereq` answers, including when the offer is no longer a
  get-side shortfall on this order (it fired, or the basket moved). **No new error code.**
- **A separate route, not a `side=` flag on `resolvePrereq`**, so each door's name stays true.
- **Empty `items`** means the stock filter left nothing for this arm at this plant. The console says
  *not available at this store*; it does not read it as "the arm has no products".
- **The client's add** is the existing `addItem`: the row's `itemNumber` and the arm's remaining need
  (`need − have`, at least 1), never a price. Nothing is optimistic: the next `SessionState` either
  fires the offer (the near-miss is gone and `firedPromotions` carries the engine's money) or, under
  `each`, shows the arm met.
- **Keyed client-side by transaction, offer, arm and plant**, so a store change re-resolves at the new
  plant rather than reusing the old one's stock.

### 3.8 `CustomerHistory` — the caller's last orders and usual items (v1.13)

**v1.13, additive** ([983](../../983-the-console-is-built-around-the-caller-spec.md) C2/D11, client
[990](../../990-last-orders-reorder-all-and-usual-items.md)). Server half: BackOffice
[4455](C:\Work\DMSCO\BackOffice\.issues\4455-callcenter-customer-history-read.md) — **not yet
built**; the console builds against a stub of exactly this shape. The field names are 4455's.

```
GET CallCenterWeb/CustomerHistory?transactionId=…
→ {
    "orders": [                         // the last 5, newest first; null ⇒ could not load
      { "orderNumber": "1000004417", "date": "2026-10-01T10:12:00",
        "channel": "CallCenter",        // call center / online / store — exact values are 4455's
        "status": "Delivered", "payable": 64.30,
        "items": [ { "itemNumber": "100001", "description": "…", "qty": 2, "uom": "PAC" } ] }
    ],
    "usual": [                          // top 8 by number of ORDERS over 12 months; null ⇒ could not load
      { "itemNumber": "100001", "description": "…", "timesBought": 6 }
    ]
  }
```

**The rules.**

1. **Scoped to the session's attached customer, server-side.** The client sends the transaction id
   and nothing else, the door rule of 137/801 (as `CustomerRequests`). With no customer attached it
   refuses `NO_CUSTOMER_ATTACHED`; the console never calls it before an attach.
2. **Read once per attached customer** (D11). The client keys it by the customer and does not re-read
   during the call.
3. **`null` is not `[]`.** A degraded source answers `success: true` with `orders: null` and
   `usual: null`, drawn as *could not load*. An empty list means *no history*.
4. **Ties in `usual[]` are broken by the most recent order; cancelled orders are shown in `orders[]`
   with their status and excluded from `usual[]`.** Both are the server's.
5. **`payable` is drawn as given**, never re-summed from items (law 4). A reorder re-prices: the
   items go back through `addItem`, one at a time, and the engine prices them today.
6. **Reorder is not a verb.** *Reorder all* is N `addItem`s through the normal path (§4: one
   `requestId` per line), stopping at the first `SESSION_BUSY` that outlives the §6.1 schedule; any
   other refusal is that line's, shown with the server's message, and the rest continue.

**No new error code, no new capability** — `canAddItem` gates the reorder and the usual-item adds
exactly as it gates every add.

### 3.9 `OfferWhatIf` — the basket priced as if the offer were completed (v1.14)

**v1.14, additive** ([995](../../995-the-agent-reads-an-offer-the-way-the-caller-hears-it-spec.md) C3/D5,
the owner's amendment of 574 US26; client
[997](../../997-the-offer-sheet-shows-what-the-caller-would-save-from-the-engine.md)). Server half: BackOffice
[4459](C:\Work\DMSCO\BackOffice\.issues\4459-callcenter-offer-what-if-read.md) — **built** (pricing2
610d7354a; `CallCenterOfferWhatIfService`, tests `CallCenterOfferWhatIfTests`). Read **on demand**, once
per offer-sheet open and once per basket change while it is open; the client never prefetches.

```
GET CallCenterWeb/OfferWhatIf?transactionId=…&offerId=OMS000004571
→ {
    "contractVersion": "1.14",
    "offerId": "OMS000004571",          // the near-miss address (§3.1), echoed
    "adds": [ { "itemNumber": "509366", "qty": 3, "uom": "EA" } ],   // qty in the item's BASE unit; uom = the bonus buy's, or null
    "fires": true,                      // the offer's bonus buy is applied after the adds
    "saving": -98.00,                   // NEGATIVE, VAT-INCLUSIVE, the offer's OWN conditions only — NOT firedPromotions[].amount's basis (rule 4)
    "payableBefore": 98.00,             // basket gross now, delivery fee excluded
    "payableAfter": 294.00,             // basket gross with the adds, delivery fee excluded
    "unitAfter": 73.50                  // VAT-inclusive per unit of the offer's item; null unless single-item and firing
  }
```

**The rules.**

1. **One claim-free engine run, and it writes nothing.** The order's own pricing header (plant, seat,
   tier, groups, procedure) and its persisted lines and conditions are read as columns — never resumed —
   and priced in a throwaway context, the price check's sibling (§3.4) widened to the basket. It never
   answers `SESSION_BUSY`, never moves the order's `version`, and the client does not ride the busy
   schedule.
2. **The client sends `transactionId` and `offerId` and nothing else.** Items, quantities and money are
   the server's. A blank `offerId` is never sent (859).
3. **`adds[]`** is what completes the offer. A `material` prerequisite: the missing buy quantity
   (`unitsNeed − unitsHave`) plus the get quantity of the get material, merged into one row when the get
   item is the buy item (*Buy 3, get the 4th free* with 1 in the basket ⇒ `509366 × 3`); a different
   single get material is its own row. A `grouping`: the top-ranked, in-stock member by `resolvePrereq`'s
   own ranking (§3.3). A value threshold or a coupon gate has nothing to add: `adds: []`, `fires: false`,
   `saving: 0`, `payableAfter = payableBefore`. **`qty` counts the item's base unit**, because that is
   what the engine counts a bonus buy in (`BonusBuySession.GetBaseQuantity`); `uom` is the unit the bonus
   buy names for that side (its prerequisite's or its get condition's), or `null` when the record names
   none. **An item already on the order is priced as its own line growing** (what `changeQty` does, since
   `addItem` refuses a repeat add with `ITEM_ALREADY_ON_ORDER`, any unit), **converted into that line's own
   unit** by the engine's conversion (`1 unit = numerator / denominator × base`) — and only when that is a
   whole quantity of the line's unit and the line may grow: a free-goods line, a `Frozen`, `ReplaceOnly`
   or `Limited` line, or one at its `MaxQuantity` cap is never grown. Otherwise the add is priced as a new
   line in the base unit (3 EA beside 1 BOX of 10 is a new EA line, never 4 BOX).
   *Client:* the sheet's and the card's *Add* follow the same rule — an item on a line in the add's unit
   is that line's `changeQty` to its quantity plus the add's; an item not on the order is an `addItem`
   carrying `uom`. 🚩 An item on a line in **another** unit is not sent: a real `addItem` would be
   refused and the client never converts units, so the console says to change that line in the basket.
4. **`saving`** sums only the conditions carrying the offer's own bonus-buy number, carried to
   VAT-inclusive at each line's own VAT rate, read off the line's tax condition while it still had a
   taxable base (so the line the offer makes free saves its whole gross: *buy 2, get another item at
   100.00 free* is `-100.00`, not the ex-VAT `-86.96`), rounded to the currency's minor unit. **Negative**;
   `0` when the offer still does not fire. A coupon or another offer on another line is never counted.
   ⚠ **Basis: `saving` is VAT-inclusive; `firedPromotions[].amount` is NOT.** That field is the engine's
   `AppliedBonusBuy.TotalDiscountValue`, the raw sum of the same conditions' values, which the engine
   prices **ex-VAT** (a discount posts into the line's net; `MWST` is a separate condition on top). On the
   owner's case the state's `firedPromotions[].amount` after the add reads about `-85.22` where `saving`
   reads `-98.00`. The two are not expected to be equal; `saving` ≈ `amount × (1 + VAT rate)`.
   *Client:* the sheet shows the size as *Saves · incl. VAT*; *Applied* and card D show the fired amount
   as *before VAT*.
5. **`payableBefore` / `payableAfter`** are `totals.gross` for the basket now and with the adds; a
   delivery-fee line is excluded from both, and the delivery-fee quote (§2) is never in them.
   **`unitAfter`** is only for a firing offer whose get item **is** the buy item
   (`definition.getSameItem`) on a material prerequisite, and `null` when the item's lines are in
   different units.
6. **Read on demand, never fanned out** (D5). The client asks only while the offer sheet is open, keyed
   by transaction, offer **and basket `version`**: any basket change makes it a different question, and
   the open sheet re-reads it once. A closed card never asks.
7. **The figures are drawn as given** (law 4). The client never sums, subtracts or divides them; with
   `unitAfter: null` there is no per-unit figure. Until the read answers, and when it fails, the sheet
   shows the offer's definition and *"Couldn't price this right now"*, never a client figure (995 D5).

**Refusals:** the session's own (§7) and the price check's opening gate (§2.3), plus:

| Code | When | Client |
|---|---|---|
| `ITEM_NOT_FOUND` | *"That offer is not a near-miss on this order any more"*: `offerId` is not among the basket's near-misses. Nothing is priced. **The only code on this read that means the card is stale.** | says the offer is no longer one step away and re-reads the order; the sheet closes when the near-miss is gone |
| `NO_PRICE_AT_PLANT` | The engine could not price the basket or the adds (the price check's mapping, §3.4). Also when the offer's bonus-buy record cannot be read: without its definition the get quantity is unknown, so an incomplete add is never priced (*"This offer's details could not be read right now…"*). | keeps the card, *"Couldn't price this right now"* and the server's sentence |
| `ITEM_NOT_SELLABLE` | The engine refuses a unit of measure the item does not carry (`InvalidUom`, the price check's mapping), or an add's item is not in the article catalogue (its own message, naming the item). | keeps the card, *"Couldn't price this right now"* and the server's sentence |

**No new error code, no new capability** — the door is `ResolvePrereq`'s.

---

## 4. Idempotency — `requestId`

Every mutating verb carries a client-minted ULID. **One user action = one `requestId`**, reused
verbatim across every retry of that action, including a retry that carries a `confirmToken`.

```
1st   POST AddItem { requestId: R }        → 200 SessionState(v12) replayed:false
retry POST AddItem { requestId: R }        → 200 SessionState(v12) replayed:true   // not re-applied
new   POST AddItem { requestId: R' }       → 200 SessionState(v13)                 // a real second add
```

- The ledger is a **bounded ring of the last 50 applied `requestId`s on the `CallCenterSession`
  sidecar row** — not a new table, not the engine snapshot. Fifty comfortably exceeds any plausible
  in-flight window on a single call.
- A replay returns the **current** state, not the state as of the original apply. The client renders
  latest truth; it is not replaying history.
- **Ordering across the two stores is load-bearing** ([§6.4](#64-two-stores-one-projection)).

---

## 5. Confirmation — `pendingConfirmation`

A verb that needs the agent to accept something returns `200`, `success:true`, the **unchanged**
state, and:

```jsonc
"pendingConfirmation": {
  "kind": "storeChange",              // storeChange | belowAtp | activePrescription (v1.15)
  "confirmToken": "01JC8QF…",
  "expiresInMs": 120000,
  "detail": { /* kind-specific, below */ }
}
```

Re-sending the **same verb** with the **same `requestId`** plus `confirmToken` commits exactly what
was previewed. The token pins the previewed change: the server re-derives it and, if the basket has
moved underneath, refuses `CONFIRM_TOKEN_STALE` — the agent is re-shown a fresh preview rather than
committing a diff they never saw. Tokens are single-use and expire in 2 minutes.

Nothing else on this map is two-phase. A verb never returns both a mutation and a
`pendingConfirmation`.

### 5.1 `kind: "storeChange"`

Raised by `setAddress` (the usual path — the plant is *derived* from the address district via
CC2's `tempStoreCode || storeCode` rule, [132](../../132-header-capture-inventory.md)) and by
`setStore` (explicit operator override) **whenever lines exist and the plant would move**. An empty
basket or an unchanged plant applies inline with no confirmation at all.

v1.1: `setFulfilment` **never raises this** — the flip does not move the plant ([§2.2](#22-deliverytype--the-fulfilment-axis-v11)).
It is raised on the *re-derivation* a `PickInStore → Delivery` flip triggers, which reaches this path
through `setAddress`'s existing rule, not through a second one.

```jsonc
"detail": {
  "fromPlant": "1101", "toPlant": "1204",
  "lineDiffs": [ { "lineId": "L1", "fromGross": 27.60, "toGross": 25.30 } ],
  "promotionsMoved": [ { "offerId": "BBY-4471", "fromAmount": -8.40, "toAmount": -6.00 } ],
  "unpriceableLines": [ { "lineId": "L3", "itemNumber": "300921", "reason": "NO_PRICE_AT_PLANT" } ],
  "atpReFreeze": [ { "lineId": "L1", "fromQty": 5, "toQty": 2, "belowAfter": false } ]
}
```

- The preview is the engine door **run and not persisted** — free under resume-per-request, which is
  why there is no `dryRun` flag ([129](../../129-rebind-store-door.md)).
- If `unpriceableLines` is non-empty the commit **refuses atomically** with `REBIND_REFUSED`; the
  agent must void those lines first. Nothing partial is ever persisted.
- The rebind re-prices with `"C" NewPricingAndKeepManual`, so the coupon line and `DFEE` survive.
- ATP is **re-frozen** from a caller-supplied per-line map (the engine never reads stock); old→new
  is kept in the audit and shown as `atpReFreeze`.
- Promotion *selection* does not change on a rebind — only its value (`Plant` occurs once in
  `SIS.Pricing.Core`; BBY keys on Origin, which is sticky).

### 5.2 `kind: "belowAtp"`

Raised by `addItem` and `changeQty` when the requested quantity exceeds availability at the order's
plant. ATP is a **soft** gate: the confirm always succeeds, it is never a block.

```jsonc
"detail": { "itemNumber": "100001", "requested": 5, "available": 2, "plant": "1101" }
```

On commit the line carries `belowAtpAtScan: true` and the header `hasBelowAtp: true` — the
BackOffice fraud signal (285/286). **The token is the audit record**: it proves the agent was shown
the number they accepted, which a client-set boolean could not. Where the stock read degraded
(`known:false`) there is no confirmation at all — unknown ATP never gates entry (287).

### 5.3 `kind: "activePrescription"`

**v1.15** ([1006](../../1006-wasfaty-and-nphies-orders-from-the-call-center-console-spec.md) D5, BackOffice 4488).
Raised by `submit` on a Wasfaty / Nphies order when OMS already holds an open order for the same document type,
patient ID and reference (the active-prescription check CC1 and CC2 read: an open `P2E` order in the last 25
days). A **warning**: the confirm always mints. It is the one ask `submit` makes, so its answer is a
`SubmitResult` ([§8.3](#83-submitresult)) with `outcome: "pendingConfirmation"`, `documentNo: null` and the
unchanged state carrying the block. Nothing is minted.

```jsonc
"detail": { "documentNo": "2000010969", "storeCode": "P516", "documentDate": "2026-11-28T10:41:26" }
```

- `documentNo` names the latest of the open orders (the console's *"already has an open order, {documentNo}"*).
- Re-sending `submit` with the `confirmToken` mints. The token pins the prescription, the open orders and the
  basket (lines, quantities, store, payable): a basket that moved is `CONFIRM_TOKEN_STALE` (409), as a
  `belowAtp` token is, and the agent re-submits without the token to be asked again.
- A check that cannot be read is `SUBMIT_UNAVAILABLE` (503, transient), never a silent mint.
- The order's **own** minted order (`OrderNo` = its `transactionId`, the once-only key) is never a hit: a
  retried submit whose mint already landed answers `alreadySubmitted`, not this ask.

---

## 6. Concurrency, staleness, ordering

### 6.1 The claim

15 s strict lease, held for one request, released in `finally`, no heartbeats
([127](../../127-engine-session-lifecycle.md)). A collision returns `SESSION_BUSY` with
`retryAfterMs`. The client retries with backoff `0 · 400 · 800 · 1600 · 3200 ms` — a ~15 s ceiling
matching the worst-case self-lockout — **in `features/callcenter/api.ts`, never in
`src/core/api.ts`**: lease semantics must not enter the layer every back-office grid shares. After
the ceiling the console draws a "still busy" state offering a manual retry, and `getState` is the
universal recovery action after any conflict.

### 6.2 The second tab, and the stale tab

One order per agent, per-agent `register`, so a second tab is *granted* the claim, not refused —
the two tabs serialize through the lease and both see the same basket via `version`. A response
carrying a lower `version` than the one on screen is discarded ([§2.1](#21-field-rules)).

The dangerous case is the **stale tab on a dead order**: the agent abandoned A, opened B for a new
caller, and a forgotten tab still showing A fires an add. Because `transactionId` is explicit and
validated, that add is refused `SESSION_CLOSED` with `reason: "abandoned"`. It can never land on B.
This is the same harm 127 refused auto-resume to prevent, closed on the other side.

### 6.3 The attach-before-address ordering constraint

137 scoped the five `CustomerAddresses` routes **server-side to the session's attached customer**,
because the originals are unscoped (`DeleteCustomerAddress` takes only an `addressNumber`). So the
address book is **unreachable before `attachCustomer`** and `setAddress` before attach is a real
wire state, not a UI nicety:

- `capabilities.canOpenAddressBook` is `false` until a customer is attached.
- `setAddress` without a customer → `NO_CUSTOMER_ATTACHED`.
- An address belonging to someone else → `ADDRESS_NOT_FOR_CUSTOMER` (never "not found" — the
  distinction matters for support, and both are refusals rather than silent empties).
- `removeCustomer` **clears the address, the derived plant is retained**, and any subsequent
  `setAddress` re-derives it through the normal confirm path.
- v1.3: `removeCustomer` **with lines already on the order keeps the lines** — owner ruling. The
  basket stays priced at the plant it has; only the gate shuts, so the item command line disappears
  ([§2.3](#23-the-opening-gate-v13)) and re-attaching a caller re-opens it. `plantSource` is **not**
  rewound to `seededAtOpen`: a store that was chosen stays chosen, and the ordinary "wrong caller,
  same items" correction costs nothing. This state has **no WPF precedent** — CC2 has no basket, so
  the situation cannot arise there; it is one the web creates by making the engine session live from
  the first keystroke, the same way 154's mid-basket fulfilment flip was.
- v1.1: under `PickInStore` the address book is unreachable for a **second, independent** reason —
  the order has no address at all ([§2.2](#22-deliverytype--the-fulfilment-axis-v11)). Both gates
  report through the same `capabilities.canOpenAddressBook: false`, so a client that only reads the
  capability needs no mode-specific branch.

### 6.4 Two stores, one projection

The engine snapshot lives in the **HQ store DB**; the `CallCenterSession` sidecar lives in
**SIS.Api's** DB. There is no distributed transaction. The ordering rule is therefore part of the
contract, not an implementation detail:

```
1. reserve requestId on the sidecar   (state = inFlight)
2. claim → resume → mutate → persist  (engine)
3. mark requestId applied + write any sidecar header field
4. release claim
```

- A crash **between 1 and 2** leaves an `inFlight` marker: the retry sees it, cannot know whether the
  engine applied, and answers `SESSION_BUSY` until it can resolve by reading the engine version
  recorded at step 1. It never blindly re-applies.
- A crash **between 2 and 3** leaves the engine ahead of the sidecar: the retry finds the recorded
  pre-mutation version *below* the engine's current version, concludes the mutation applied, and
  completes step 3 idempotently. This is why step 1 records the version it is about to mutate from.
- Reversing 1 and 2 would let a crash produce a double-apply on retry. 🚩 **This ordering is the
  single most fragile thing in the contract and belongs in 804's acceptance tests.**
- Sidecar-only fields are never price-affecting, so an orphaned sidecar row is recoverable and an
  orphaned engine transaction is swept at 12 h (127).

### 6.5 The two address-book writes that are order acts (v1.9)

Added by [179](../../179-the-address-editor-and-its-capture-contract.md). The address book is a
**customer** store reached through [801](C:\Work\DMSCO\BackOffice\.issues\801-callcenter-web-door.md)'s
five `CallCenterWeb/CustomerAddresses*` routes — not through this contract. Three of the five are
pure book acts and this document has nothing to say about them (create a *new* address, edit one the
order is **not** using, set a default). **Two of them reach into the order**, and because they arrive
on a different door than the verb that would notice, the rule has to be written here or nowhere.

**1. Editing the address the order holds re-pins the store.** The map has already ruled that the
district→store derivation is *"pinned at the moment the operator picks **or edits** an address"*
([126](../../126-web-call-center.md), Out of scope). But `setAddress` carries only an
`addressNumber`, and an edit does not change it — so a `PUT` that moves an address from Al Malqa to
Al Olaya changes the **book row** while the order keeps a plant derived from a district that address
no longer sits in, and `header.address.line` keeps rendering the old composition. Nothing on the
wire would say so.

> **The rule: after a successful `PUT` of the address whose `addressNumber` equals
> `header.address.addressNumber`, the console re-issues `setAddress` with that same
> `addressNumber`.** No new verb — `setAddress` already carries the whole re-derivation, already
> raises the [§5.1](#51-kind-storechange) `storeChange` confirmation when there are lines, and
> already refuses `NO_DELIVERY_STORE_FOR_DISTRICT`. An edit is a book write followed by a re-pin,
> and the agent sees exactly the store-move preview a different address would have shown them.

🚩 **The server must not short-circuit a same-number `setAddress` as a no-op.** This is the one place
where a call that looks idempotent is genuinely state-changing: same `addressNumber` in, a different
plant possibly out. An early-return on *"they already have this address"* would make the edit silent
in exactly the case the rule exists for. (`requestId` replay is unaffected — a *replay* returns the
recorded answer, which is correct; a *fresh* request must re-derive.)

⚠ Consequence worth naming: an edit can leave the book row saved and the order **refusing** it —
the agent edits their own current address into a district carrying no store, the `PUT` succeeds and
the re-pin answers `NO_DELIVERY_STORE_FOR_DISTRICT`. The order keeps the plant and address it had;
the book keeps the edit. That is the honest outcome (the customer's address really is what they
said) and the console says the order cannot be delivered from it, rather than rolling back a
correction the caller just made.

**2. Deleting the address the order holds is refused.** The order's sidecar keeps an
`AddressNumber`, not a copy of the fields — and the submit builder copies address **fields** onto the
document (`Cc2DocumentHeaderBuilder.ApplyShippingAddress`), so the web's submit path re-reads the
book. `SdAddressService.GetCustomerAddresses` filters `IsDeleted = 0`. A delete of the current
address therefore produces a delivery order that **cannot build a shipping address at submit** — an
order broken at the last step by an act on a different door.

> **The rule: `DELETE CallCenterWeb/CustomerAddresses` refuses when the target is the session's
> current `addressNumber` — `ADDRESS_IN_USE_BY_ORDER` (409, §7).** The console also omits the delete
> control on that row (`AddressChoice.isCurrent` already exists), but the refusal is the guard and
> the omission is the courtesy: a client-side rule alone is the second implementation this contract
> keeps refusing to have.

The alternative — allow the delete and clear the order's address — was rejected: it cascades a
**book** act into **order** state, silently shutting the opening gate ([§2.3](#23-the-opening-gate-v13))
mid-call and, under `Delivery`, discarding the store derivation with it. A caller tidying their
address book must not lose the order they are placing.

### 6.6 The loyalty sign-up, narrowed (v1.10)

Added by [159](../../159-coupon-and-loyalty-signup-drawn.md). `CallCenterWeb/SignUpByBranch` and
`ConfirmSignUpByBranch` are two of [801](C:\Work\DMSCO\BackOffice\.issues\801-callcenter-web-door.md)'s
**verbatim** delegations — they precede customer attach, so there is no session to scope them to and
the grant is their whole boundary. v1.10 stops one of them being verbatim, on the same ground 801
removed `?customerId=` on.

> **`branchId` is OFF both request bodies.** The console sends
> `{ requestId, countryCode, mobile, preferredLanguage?[, otp, referralCode] }` and nothing else.

`BranchId` is written to the member's `CreatedByBranchId` **permanently**, plus every
`LogMemberUpdate` row and every member-action row — and `LoySignUpByBranchRequestValidator` does not
require it. A verbatim pass-through therefore let any signed-in agent holding the console grant
credit **any pharmacy in the estate** with an enrolment, or none at all. The server stamps the call
centre's own store code from configuration (`CallCenter.BranchId`, with a shipped default), exactly
as [878](C:\Work\DMSCO\BackOffice\.issues\878-cc-address-capture-and-order-acts.md) stamps
`CountryKey` / `LanguageKey` / `AddressType` on the address capture.

🚩 **And the mobile is normalised server-side.** CC2 builds the enrolled number itself (dialling code
+ local, leading zero stripped **for SA only**) out of a country list compiled into the WPF client.
Reimplementing that in the console would put one rule in two clients over the value the loyalty base
is **keyed on** — [156](../../156-delivery-fee-shared-rule.md)'s exact failure — and the two would
eventually enrol the same caller twice. So the console sends `countryCode` and `mobile` **as typed**
and draws its dialling-code line as a *display preview* only.

⚠ A body that still carries `branchId` is **ignored**, never refused — which is why this is a minor
bump on the request side. The property does not exist on the server type, so there is nothing to
discard silently and nothing to start honouring later.

---

## 7. Error taxonomy

Every refusal is a non-2xx carrying the envelope with `success:false`, `message` (human, server-
supplied — the client passes it through as data, no key needed) and `errors[0].errorCode` (machine).
`src/core/api.ts` already maps this shape to `ApiError(kind:'business')`; `apiErrorCode()` is how the
console branches.

| Code | HTTP | `ApiError` kind | Meaning / client action |
|---|---|---|---|
| `SESSION_BUSY` | 409 | business | Claim collision. **Auto-retry** with `retryAfterMs`, bounded (§6.1) |
| `NOT_YOUR_SESSION` | 403 | business | The transaction belongs to another register. Hard stop; offer `getState` on own order |
| `SESSION_CLOSED` | 409 | business | Carries `reason: submitted \| abandoned \| swept`. Stale tab; console returns to the start |
| `SESSION_ALREADY_OPEN` | — | — | **Not an error.** `open` answers this on the success path as `OpenResult.outcome = 'refusedExisting'` (§8.1) |
| `CONFIRM_TOKEN_STALE` | 409 | business | The basket moved under a preview. Re-issue: the client re-sends without the token and re-shows the fresh preview |
| `CONFIRM_TOKEN_INVALID` | 400 | business | Unknown, expired, or already-used token |
| `REBIND_REFUSED` | 409 | business | Atomic refusal; carries `unpriceableLines[]`. Agent voids those lines and retries |
| `NO_CUSTOMER_ATTACHED` | 409 | business | Address book / `setAddress` before `attachCustomer` (§6.3). v1.3: also `addItem` against the opening gate (§2.3) |
| `STORE_NOT_CHOSEN` | 409 | business | **v1.3** — `addItem` while `plantSource == "seededAtOpen"`. Also the `submitBlockers` entry that puts the store chip in its attention state (§2.3) |
| `NO_DELIVERY_STORE_FOR_DISTRICT` | 409 | business | **v1.3** — `setAddress` on a district carrying neither `StoreCode` nor `TempStoreCode`. A hard block: the row stays visible and unpickable (§2.3) |
| `NO_INSURANCE_STORE_FOR_DISTRICT` | 409 | business | **v1.15** — `setAddress`, `setOrderType` or `setFulfilment` (to `Delivery`) on an **Nphies delivery** whose district carries neither `InsuranceStoreCode` nor `TempStoreCode`. Never routed to the regular store; nothing changed ([§2.8a](#28a-ordertype--the-order-type-v115)) |
| `PAYMENT_TYPE_FORCED` | 409 | business | **v1.4** — `setPaymentType` on an order whose `paymentTypeForcedReason` is non-null. Typed in v1.4 with no rule; **raised since v1.15** on a Wasfaty / Nphies order (`detail.reason = "orderType"`, [§2.8a](#28a-ordertype--the-order-type-v115)), by `setPaymentType` and by `linkRequest` of a Tamara request |
| `PAYMENT_TYPE_INVALID` | 400 | business | **v1.4** — a value outside `CashOnDelivery \| Online`. Covers `Receivable`, which is **reserved and refused** in phase 1 (§2.4) |
| `ORDER_TYPE_NOT_OFFERED` | 409 | business | **v1.15** — `setOrderType` with a type outside `capabilities.orderTypes`: not one of the three, one this seat may not mint, or a prescription type on a Tamara-linked order. Nothing changed ([§2.8a](#28a-ordertype--the-order-type-v115)) |
| `PATIENT_ID_INVALID` | 400 | business | **v1.15** — `setPrescription` with a patient ID that is not exactly 10 digits after trimming. Nothing changed ([§2.8a](#28a-ordertype--the-order-type-v115)) |
| `REFERENCE_REQUIRED` | 400 | business | **v1.15** — `setPrescription` with a reference blank after trimming (or over 50 characters). Nothing changed ([§2.8a](#28a-ordertype--the-order-type-v115)) |
| `ADDRESS_NOT_FOR_CUSTOMER` | 403 | business | Address belongs to a different customer |
| `ADDRESS_IN_USE_BY_ORDER` | 409 | business | **v1.9** — `DELETE CallCenterWeb/CustomerAddresses` against the address the open order currently holds ([§6.5](#65-the-two-address-book-writes-that-are-order-acts-v19)). The console omits the control too, but this is the guard |
| `ITEM_NOT_SELLABLE` | 409 | business | Fails CC1's whitelist / blocked / wrong `ItemType` (131) |
| `ITEM_NOT_FOUND` | 404 | business | Unknown item number at this client |
| `NO_PRICE_AT_PLANT` | 409 | business | The item does not price at the order's store |
| `UOM_NOT_AVAILABLE` | 409 | business | Requested UoM not valid for the item |
| `LINE_NOT_FOUND` | 404 | business | `lineId` no longer exists (usually a stale screen) |
| `QTY_INVALID` | 400 | business | Zero, negative, or beyond the per-line cap |
| `COUPON_REJECTED` | 409 | business | Carries the engine's own reason sub-code; never a crash |
| `COUPON_ALREADY_APPLIED` | 409 | business | Idempotent-ish duplicate the agent should see |
| `COUPON_REVERSAL_REFUSED` | 409 | business | v1.10 — the coupon service would not release the code, so **the void never ran**: the order is untouched and the coupon is still on it. The opposite of what a failed remove normally means (§2.7) |
| `SLOT_UNAVAILABLE` | 409 | business | Slot no longer active (CLCN's *soft* gate — a warning path, not a submit blocker) |
| `SOURCE_REFERENCE_REQUIRED` | 400 | business | Mandatory source reference missing |
| `SUBMIT_REFUSED` | 409 | business | 133's `refused`. Carries `field` naming what to fix. Transaction stays Open |
| `SUBMIT_UNAVAILABLE` | 503-with-envelope | business | 133's `unavailable`. Transient; transaction stays **Open and retryable**. Deliberately *not* mapped to `server` |
| `CONSOLE_NOT_GRANTED` | 403 | business | The grant probe failed. The console draws its own way home (134 — it is chrome-less) |
| — | 401 | auth | Handled entirely by `core/api.ts`'s `handle401`; feature code never catches it |

**There is no `unknown` submit state.** 133's in-process ruling removes the in-flight gap that would
produce one. **`SUBMIT_UNAVAILABLE` returns 503 but must carry the envelope**, or `core/api.ts` maps
it to `kind:'server'` and the console shows "unexpected" for a routine retryable outcome —
a conformance-test assertion, not a note.

---

## 8. The three non-`SessionState` results

### 8.1 `OpenResult`

```jsonc
{ "outcome": "opened", "state": { /* SessionState */ }, "existing": null }
```
```jsonc
{ "outcome": "refusedExisting", "state": null,
  "existing": { "transactionId": "01JC8…", "customerName": "…", "lineCount": 4,
                "openedAt": "2026-07-27T08:41:00Z", "plant": "1101" } }
```

A refusal, but on the **success path** — it is a choice, not a failure. The console offers *resume*
(`getState` on that id) or *abandon-and-open-fresh* (`abandon` then `open`). **Never silent
auto-resume**: an agent who has just picked up a new caller must not inherit the previous caller's
basket (127). This is also the reconnect story after any crash, refresh, or closed tab.

### 8.2 `AbandonResult`

```jsonc
{ "outcome": "abandoned", "transactionId": "01JC8…" }
```

`VoidTransactionAsync`. Coupon reversal rides for free via `CollectReversalContexts()` — **provided
SIS.Api registers the reversal handlers** (a composition requirement, 127). No state is returned:
there is nothing left to render.

### 8.3 `SubmitResult`

```jsonc
{ "outcome": "submitted",        "documentNo": "0090012345", "state": { /* status:"submitted" */ } }
{ "outcome": "alreadySubmitted", "documentNo": "0090012345", "state": { /* status:"submitted" */ } }
```

Both are **successes and the client treats them identically** — once-only is `(OrderNo, DocumentType)`
with `OrderNo := TransactionId`, and on the already-submitted path the server still completes the
local tail (133). `refused` and `unavailable` are the error path (§7).

**v1.15** (4488) — the third outcome is an ask, not a success: `{ "outcome": "pendingConfirmation",
"documentNo": null, "state": { /* status:"open", pendingConfirmation: { kind: "activePrescription", … } */ } }`
([§5.3](#53-kind-activeprescription)). Submit then takes one more field, `confirmToken?`, on the re-send.

Submit takes **only the transaction id**: no document, no lines, no amounts, no fee. The CLCN
document is built server-side from engine state by `Cc2DocumentHeaderBuilder` over the sidecar row
(map note 3). The **delivery fee is quoted live in `totals` as lines change**, not computed at
submit.

⚠ **v1.5 clears the flag that stood here.** The rule is no longer WPF-resident: BackOffice 786 §2
extracted it to `CallCenterDeliveryFeePolicy`, a pure static both hosts call — the till through
`POSCommon.ShippingAmount`, SIS.Api through both `QuoteDeliveryFeeAsync` and the submit — over the
same `PosConfig`-backed options in the same HQ store DB. The quote and the charge are the same
computation over the same inputs, so 133's *"or the web quotes a different fee from the till"* is
closed. See [156](../../156-delivery-fee-shared-rule.md) and its
[research note](../156-delivery-fee/RESEARCH.md); the residual is that the two calls **recompute
rather than pin**, so a call crossing a campaign boundary can quote one number and charge another —
named there, deliberately not fixed here, because pinning would contradict *quoted live*.

---

## 9. Revision protocol

The contract is **this document**, in `oms-react`, linked from every BackOffice issue on the map.

- **Every response carries `contractVersion` (`"major.minor"`).** The client checks it on the first
  response of a session.
- **Additive changes** — a new optional field, a new error code, a new `skipReason` category — bump
  the **minor** and land by either track editing this document. No ceremony, no owner ruling. Clients
  **ignore unknown fields by rule**, so an additive change can ship server-first.
- **Breaking changes** — a removed or renamed field, a changed meaning, a changed status code — bump
  the **major**, require an **owner ruling**, and land as a dated entry in
  [§10 Amendments](#10-amendments), appended, never rewritten in place.
- **Major mismatch is a client hard stop**: the console refuses to run and asks to be updated rather
  than mis-rendering money. Minor drift in either direction is fine.
- **Conformance is the enforcement.** The backend track owes `CcContractFixtureTests` — the eight
  scenarios of [§11](#11-fixtures), serialized from real responses and diffed against the committed
  fixtures. A drift that the version rules permit shows up there as a diff to accept; one they don't
  shows up as a failing build.
- Note 15 expects **one deliberate revision after first integration**. That revision is the moment
  the provisional fixtures are replaced by captures — one event, not a negotiation.

---

## 10. Amendments

| Version | Date | Change | Kind | Ruled by |
|---|---|---|---|---|
| 1.0 | 2026-07-27 | Frozen. | — | [136](../../136-session-api-contract.md) |
| 1.1 | 2026-07-27 | **The fulfilment-mode axis.** New `header.deliveryType`, new `setFulfilment` verb, new `capabilities.canChangeFulfilment`, new fixture 09. Both modes in phase 1. | **minor — additive** | [154](../../154-fulfilment-mode-and-store-choice.md) |
| 1.2 | 2026-07-28 | **Two optional request fields, from the server build.** `addItem.uom?` — `ScanOptions.Uom` already exists, and an agent adding a box rather than a strip should not have to add-then-change; absent ⇒ the engine's own default unit, exactly as before. `setSlot.day? / description? / from? / to?` — the CLCN header stamps all five slot fields (`CreateDocument :18730-18734`) and the slot catalogue is deliberately **not** on this door ([137](../../137-callcenter-web-door.md) kept the reference reads on their existing routes), so the client passes back the slot it already picked rather than the server re-resolving it through a route that would have to be added. Neither field is price-affecting and both are optional, so a client that sends neither is unchanged. | **minor — additive** | [804](C:\Work\DMSCO\BackOffice\.issues\804-cc-session-contract-server-obligations.md) |
| 1.2 | 2026-07-28 | **The fixtures became CAPTURES** ([§11](#11-fixtures)). Driven live against the real `CallCenterWeb/*` handlers, the engine and the serializer; `_contract.provisional` deleted, `_capture` in its place. **No wire change** — the shapes the eight v1.0 fixtures hand-authored all held, and the one difference every diff shows is `contractVersion` reading `1.2` rather than `1.0`, which is these two additive amendments, not drift. Three legs are recorded as unreachable (858 / 859 / 860) and the §5.1 diff basis is settled: `lineDiffs[].fromGross` / `toGross` are the ENGINE's gross — **pre-discount and ex-VAT** (`RepricingItemDiff.Old/NewGrossValue`), NOT the line's VAT-inclusive `lineTotal.gross`; carried as-is because the preview is what the confirm token PINS, and a computed number would pin a figure the engine never produced. `promotionsMoved` is always `[]` for the same reason: the engine's rebind diff is per LINE, not per offer. | **documentation — no wire change** | [857](C:\Work\DMSCO\BackOffice\.issues\857-cc-contract-fixture-conformance.md) |

| 1.3 | 2026-07-28 | **The opening gate** ([§2.3](#23-the-opening-gate-v13)). `canAddItem` tightens to *caller attached AND a store somebody chose*; `plantSource` gains **`seededAtOpen`** and **`chosenForPickup`** (four values); new `capabilities.canConfirmSeededStore`; new `header.orderNote` + `setOrderNote` verb; new codes `STORE_NOT_CHOSEN` and `NO_DELIVERY_STORE_FOR_DISTRICT`; `removeCustomer` keeps the lines ([§6.3](#63-the-attach-before-address-ordering-constraint)). | **minor — additive** | [175](../../175-nothing-enters-an-unaddressed-order.md) |

| 1.4 | 2026-07-29 | **The collection axis** ([§2.4](#24-paymenttype--the-collection-axis-v14)). New `header.paymentType` (`CashOnDelivery \| Online \| Receivable`, the third **reserved**), new `header.paymentTypeForcedReason`, new `setPaymentType` verb, new `capabilities.canChangePaymentType`, new codes `PAYMENT_TYPE_FORCED` and `PAYMENT_TYPE_INVALID`, new fixture 11. Default `CashOnDelivery`; an axis **independent** of `deliveryType`; not a tender — it instructs OMS to send a gateway link. | **minor — additive** | [155](../../155-payment-type-cod-or-online.md) |
| 1.5 | 2026-07-29 | **A waived delivery fee says why** ([§2.5](#25-deliveryfeewaivedreason--why-the-fee-fell-away-v15)). New `totals.deliveryFee.waivedReason` (`ThresholdReached \| PromotionalWindow \| ConfiguredOverride`, the third **reserved and unreachable in phase 1**), non-null exactly when `waived` is true. No new verb, no new code, no new capability — the console could not derive this without recomputing a server rule, and would get it wrong the day the third value becomes reachable. ⚠ The rule itself needed **no change**: [786](C:\Work\DMSCO\BackOffice\.issues\786-web-cc-submission-path.md) §2 had already extracted `CallCenterDeliveryFeePolicy` as the one copy both hosts call, which is why §8.3's *"WPF-resident"* flag is cleared in the same revision. 🚩 **Re-baselines every capture** — the field lands inside `totals`, which every fixture carries. | **additive** — a v1.4 client ignoring it renders exactly what it renders today | [156](../../156-delivery-fee-shared-rule.md) |

| 1.6 | 2026-07-29 | **The price check** ([§3.4](#34-pricecheck--what-an-item-costs-without-adding-it)). New `priceCheck` read (`GET CallCenterWeb/PriceCheck`) returning a new `PriceCheckResult`, new `capabilities.canPriceCheck`, new fixture 12. **No new error code, no change to any existing field.** The answer is a real pricing run at the order's own header — VAT-inclusive **engine money**, equal to the basket line — because the engine prices in a throwaway context that takes **no claim** (`SimulationService.Simulate`), so the read cannot collide with the agent's own basket. Always qty 1; the client sends `transactionId` + `itemNumber` and nothing else. Offers ride the §3.2 vocabulary with a new `offersComplete` flag carrying 130's discovery blocker honestly. | **minor — additive** | [157](../../157-price-check.md) |

| 1.8 | 2026-07-29 | **Two fields the drawn mode needs** ([§2.6](#26-what-the-flip-does-to-the-screen-v18)). New `header.retainedAddressLabel` — the LABEL, never the address — non-null only under `PickInStore` where an address was ever picked, so *switching back may move the store* is known before the confirmation arrives. New `capabilities.capabilityReasons` — a map keyed by capability name, valued as a typed code, carrying **why** a `can*` is false; its first use is `canChangeFulfilment: false` on a delivery-only document source (`DocumentSourcePolicyService.SupportsPickInStore` — WSFD / P2E / DKSW), and it also serves the already-shipped `canChangePaymentType`. 🚩 The client alternative to the first field was **built and rejected** by the owner: a console that remembers the last address IT saw is blank after a refresh and in a second tab, so one order reads two ways. No verb changes, no code changes, nothing frozen moves. | **minor — additive** | [176](../../176-fulfilment-mode-drawn.md) |

| 1.7 | 2026-07-29 | **Stock at other stores, read-only** ([§3.5](#35-stockelsewhere--who-else-has-it-read-only)). New `stockElsewhere` read (`GET CallCenterWeb/StockElsewhere`) returning a new `StockElsewhereResult`, new fixture 13. **No new error code, no new capability** — `canPriceCheck` gates both halves of the one "about this item" panel. It is the **only read on this contract that is a remote HTTP hop out of SIS.Api**, so `available: false` means *unknown*, never *nobody has it*, and it is a separate call from `priceCheck` precisely so a stock outage cannot cost the agent the price. `atp` is the same definition the search row already carries. Ruled **read-only**: a store change is the order's act through `setStore` + §5.1, never a one-click from an item's panel. | **minor — additive** | [158](../../158-stock-in-other-stores.md) |

| 1.9 | 2026-07-29 | **The two address-book writes that are order acts** ([§6.5](#65-the-two-address-book-writes-that-are-order-acts-v19)). One new code, `ADDRESS_IN_USE_BY_ORDER`. **No new verb, no new field, no new capability** — an edit of the order's current address re-pins the store by re-issuing the `setAddress` this contract already has, which is why the map's *"pinned at the moment the operator picks **or edits** an address"* ruling needed a rule here rather than a mechanism. 🚩 The one server obligation is a **negative** one: a same-`addressNumber` `setAddress` must not be short-circuited as a no-op, because it is the single call on this contract that looks idempotent and is not. The capture payload itself is [878](C:\Work\DMSCO\BackOffice\.issues\878-cc-address-capture-and-order-acts.md)'s, on 801's door, not this document's. | **minor — additive** | [179](../../179-the-address-editor-and-its-capture-contract.md) |

| 1.10 | 2026-07-29 | **The redeemed coupon gets a projection, a way off, and stops being offered as an add** ([2.7](#27-the-redeemed-coupon-v110)). New `header.coupons[]`; new `removeCoupon` verb; new `capabilities.canApplyCoupon` (= `canAddItem`'s predicate) and `canRemoveCoupon`; new code `COUPON_REVERSAL_REFUSED`; a fourth `nearMisses[].prereq.kind`, **`coupon`**. Two of the five are not drawings but holes: `applyCoupon` was the one verb on this contract with **no field to show its result**, and capture 02 shows the guidance strip already offering a **coupon SKU** as *add 1 more*, which qualifies the bonus buy while burning nothing. Neither the reversal ordering nor the redemption's plant stamping is new design - both are read off shipped code (issue 211, `Verbs.cs:287`). | **minor - additive** | [159](../../159-coupon-and-loyalty-signup-drawn.md) |

| 1.12 | 2026-10-03 | **Proposed. A qualified offer whose reward has no target says so** ([§3.6](#36-getshortfall--qualified-and-waiting-for-a-reward-product-v112)). Four new optional near-miss fields — `getShortfall`, `rewardLink`, `rewards[]` (one per get-side condition, with per-arm `have`/`need` and discount definition), `couponsSpent[]` — and one rule: **`isReady` is false for a get-side shortfall**, so *ready* goes back to meaning only *qualified but out-ranked*. No new code and no new capability. **One new read** ([415](../../415-one-click-on-a-reward-product-adds-it-and-the-card-gives-way-to-the-fired-promotion.md), [§3.7](#37-resolvereward--one-reward-arms-products-v112)): `GET CallCenterWeb/ResolveReward?transactionId=&offerId=&armId=` → `{ offerId, armId, reward, items, truncated, topN }`, `resolvePrereq`'s rules over a get-side condition and its refusals; a client that never calls it is unchanged. Server half: BackOffice ask BO-2, **unfiled**. (v1.11, the linked sales request of [194](../../194-the-callers-open-request-becomes-the-order.md) / BackOffice 880, is carried in the models but has no row here.) Server half: BackOffice ask BO-1, **unfiled**; the console builds against a stub of exactly this shape. | **minor — additive** | [412](../../412-a-qualified-promotion-names-the-reward-it-is-waiting-for-spec.md) |

| 1.13 | 2026-11-27 | **The receipt's original amount and discount** ([§2.1](#21-field-rules)). `totals` gains `beforeDiscount` and `discount` (positive), from the same simulation header as `net`, with `beforeDiscount − discount = net` held by the server and the delivery fee in neither. No new verb, code or capability. Server half: BackOffice [4454](C:\Work\DMSCO\BackOffice\.issues\4454-callcenter-session-totals-carry-before-discount-and-discount.md) (done; `CallCenterContract.Version` 1.13). ⚠ The server's own 1.12 is the location link (2482), while this document's 1.12 row is 412's shortfall; both sides call this addition 1.13. A session opened before the server bump still reports the `contractVersion` it opened under. | **minor — additive** — a v1.12 client ignores both fields | [983](../../983-the-console-is-built-around-the-caller-spec.md) C1 · [986](../../986-the-receipt-shows-original-discount-vat-fee-and-total.md) |
| 1.13 | 2026-11-27 | **The caller's last orders and usual items** ([§3.8](#38-customerhistory--the-callers-last-orders-and-usual-items-v113)). One new read, `GET CallCenterWeb/CustomerHistory?transactionId=` → `{ orders[] \| null, usual[] \| null }`, scoped to the attached customer; field names per BackOffice 4455. No new verb that writes, no new code, no new capability; *Reorder all* is N ordinary `addItem`s. Server half: BackOffice [4455](C:\Work\DMSCO\BackOffice\.issues\4455-callcenter-customer-history-read.md) (**open**). | **minor — additive** — a client that never calls it is unchanged | [983](../../983-the-console-is-built-around-the-caller-spec.md) C2 · [990](../../990-last-orders-reorder-all-and-usual-items.md) |
| 1.14 | 2026-11-27 | **A near-miss carries the offer's own facts** ([§3.1](#31-two-surfaces-one-pass)). `nearMisses[]` gains `definition { buyQty, buyUom, getQty, getSameItem, discountType, discountValue }`, `progress.unitsHave` / `unitsNeed`, `endsOn` and `audience { channelOnly, tiers[], callerQualifies }`, all from the bonus-buy record and the engine's found quantities. `have` / `need` are unchanged. No new verb, code or capability. Server half: BackOffice [4458](C:\Work\DMSCO\BackOffice\.issues\4458-near-miss-offers-carry-their-definition-units-end-date-and-audience.md) (done, pricing2 610d7354a). (The spec's C3, the `OfferWhatIf` read, is the next row.) | **minor — additive** — a v1.13 client ignores every field | [995](../../995-the-agent-reads-an-offer-the-way-the-caller-hears-it-spec.md) C2 · [996](../../996-the-offer-card-and-the-applied-card-say-the-offer-plainly.md) |
| 1.14 | 2026-11-27 | **Owner ruling: `nearMisses[].offerId` is never blank (C1), and the offer sheet may show the engine's money (574 US26 amended).** (1) `offerId` is `BbyHeader.OfferId` when it is set, otherwise the **BbyNumber**, the key `CallCenterPrereqResolver` already looks the offer up by (`GetBonusBuyByNumber`). Production has `OfferId` blank on all 962 live bonus buys (859's answer), so every card said *"This offer arrived without an id"*. The field keeps its name; a client that displayed `offerId` would now show a BBY number, which is why this is a ruling and not a silent fallback. (2) US26 and 138's promise said the offers region carries the definition and never a figure formatted as money. Amended: the offer **sheet** may show money, and only the engine's own what-if, read on demand when the agent opens the offer. The **card** stays definition-only, and no client arithmetic produces a saving anywhere. | **amendment — owner ruling**, kept at the minor: no client mis-renders money, and a blank id addressed nothing anyway | owner, 2026-11-27 · [995](../../995-the-agent-reads-an-offer-the-way-the-caller-hears-it-spec.md) C1 · BackOffice [859](C:\Work\DMSCO\BackOffice\.issues\859-near-miss-offer-id-is-blank.md) |
| 1.14 | 2026-11-27 | **The offer what-if** ([§3.9](#39-offerwhatif--the-basket-priced-as-if-the-offer-were-completed-v114)). One new read, `GET CallCenterWeb/OfferWhatIf?transactionId=&offerId=`, answering `{ contractVersion, offerId, adds[] { itemNumber, qty, uom }, fires, saving (negative, VAT-inclusive), payableBefore, payableAfter, unitAfter }`: the basket priced as if the offer's missing quantity were added, in one claim-free engine run that writes nothing. Read only by the open offer sheet, keyed by the basket version; the figures are drawn as given and never derived. Refusals are the session's and the price check's gate, plus the existing `ITEM_NOT_FOUND` (stale card), `NO_PRICE_AT_PLANT` and `ITEM_NOT_SELLABLE`. No new code or capability. Server half: BackOffice [4459](C:\Work\DMSCO\BackOffice\.issues\4459-callcenter-offer-what-if-read.md) (done, pricing2 610d7354a). | **minor — additive** — a v1.13 client never calls it | [995](../../995-the-agent-reads-an-offer-the-way-the-caller-hears-it-spec.md) C3 · [997](../../997-the-offer-sheet-shows-what-the-caller-would-save-from-the-engine.md) |
| 1.14 | 2026-11-28 | **Bundles, and near-misses after a resume** (walk 2026-11-28). (1) `definition` gains `getItems[] { itemNumber, description, qty, uom, discountType, discountValue, have }` and `getAll`: an offer with no buy side whose get side is AND-linked (OMS000004508, 50% off 106429 and 50% off 103436) now names both items and which one the order lacks, and `OfferWhatIf` adds the missing one. (2) `getState` (and every verb that does not re-price) answered `nearMisses: []` after a resume, because the engine's resume recalculates without the bonus-buy pass; `ResolvePrereq`, which looks the offer up in that read, refused every offer with `ITEM_NOT_FOUND`. The server now takes the near-misses from a bonus-buy pass between the engine's own memento capture and restore; lines, totals and fired promotions stay the live transaction's. Server half: BackOffice [4461](C:\Work\DMSCO\BackOffice\.issues\4461-a-resumed-order-keeps-its-near-misses.md), [4462](C:\Work\DMSCO\BackOffice\.issues\4462-a-bundle-offer-names-the-item-the-order-lacks.md). | **minor — additive** — a client without 4462 ignores both fields | [998](../../998-a-bundle-offer-names-the-item-the-caller-still-needs.md) |
| 1.14 | 2026-11-28 | **One address for an offer on every list** (promotion sweep 2026-11-28). `firedPromotions[].offerId` and `lines[].promotions[].offerId` use the same rule as `nearMisses[].offerId` (859): `BbyHeader.OfferId` when it is set, otherwise the **BbyNumber**. Before this they carried the raw `OfferId`, which is blank on every live production bonus buy, so a fired promotion read `""` and the console could not tell that the near-miss it had priced was the promotion that fired (the sheet's applied figure, the remembered definition of card D). Same field, same type; a client that matched by description keeps working. Server half: BackOffice [4463](C:\Work\DMSCO\BackOffice\.issues\4463-a-fired-promotion-is-addressed-like-its-near-miss.md) (fixed). | **minor — additive** | 999 |
| 1.15 | 2026-11-28 | **The order type is a session fact** ([§2.8a](#28a-ordertype--the-order-type-v115)). New verb `setOrderType { orderType }` (`Ordinary | Wasfaty | Nphies`) answering `{ state, removed { coupons[], promotions } }`; new `header.orderType` and `capabilities.orderTypes` (Ordinary always, Wasfaty / Nphies only while the seat may mint WSFD / NPHS); new code `ORDER_TYPE_NOT_OFFERED` (409); new `capabilityReasons.canApplyCoupon` value `ORDER_TYPE`. To a prescription type every coupon is released then voided and promotions are switched off; back to Ordinary they fire again, coupons not re-added. New fixture 16. Same minor, 4486 (D4): new verb `setPrescription { patientId, reference }`, `header.prescription`, submit blocker `MISSING_PRESCRIPTION` (Wasfaty / Nphies only), codes `PATIENT_ID_INVALID` / `REFERENCE_REQUIRED` (400). Server half: BackOffice [4485](C:\Work\DMSCO\BackOffice\.issues\4485-the-call-center-order-type-is-a-session-fact.md) (the engine verb is 4484, SIS.Pos 26.4.165). | **minor — additive** — a v1.14 client never calls the verb and orders CLCN as before | [1006](../../1006-wasfaty-and-nphies-orders-from-the-call-center-console-spec.md) D3/D10 · 1007 |
| 1.15 | 2026-11-28 | **The type rules** ([§2.8a](#28a-ordertype--the-order-type-v115)). A Wasfaty / Nphies order is cash on delivery, locked: new `paymentTypeForcedReason` value **`orderType`**, `canChangePaymentType: false` with reason `PAYMENT_TYPE_FORCED`, and `PAYMENT_TYPE_FORCED` (409) is now raised. No delivery fee on either (`amount: 0`, `waived: false`). An Nphies **delivery** routes to `tempStoreCode \|\| insuranceStoreCode`; a switch to or from Nphies re-derives the store through the `setAddress` rebind (`storeChange` on a basket with lines, so `setOrderType` takes `confirmToken?`); new code **`NO_INSURANCE_STORE_FOR_DISTRICT`** (409). Pick-in-store unchanged. Fixture 16 re-captured (its prescription legs now carry the reason). Server half: BackOffice 4487. | **minor — additive** — an Ordinary order is unchanged | [1006](../../1006-wasfaty-and-nphies-orders-from-the-call-center-console-spec.md) D6/D8/D9 · 1008 |
| 1.15 | 2026-11-28 | **The submit mints the type** ([§2.8a](#28a-ordertype--the-order-type-v115), [§5.3](#53-kind-activeprescription)). Wasfaty mints `WSFD`, Nphies `NPHS`, with `PatientId` / `CustomerNationalId` / `ApprovalNumber` from the prescription and no insurer-share condition; Ordinary is unchanged. `NO_LINES` is not a blocker on a prescription type (D2). New `pendingConfirmation.kind` **`activePrescription`** (`detail { documentNo, storeCode, documentDate }`), raised by `submit` when OMS already holds an open order for the prescription; new `SubmitResult.outcome` **`pendingConfirmation`** (`documentNo: null`); submit takes `confirmToken?`. New fixture 17. Server half: BackOffice 4488. | **minor — additive** — an Ordinary order never reads the check | [1006](../../1006-wasfaty-and-nphies-orders-from-the-call-center-console-spec.md) D2/D3/D5 · 1009 |

**Why 1.12 and not 2.0.** Four new fields, all optional, and one changed *answer*: `isReady` is now
`false` on a get-side shortfall. That reads like a changed meaning, and it is the opposite — v1.11's
`true` was the field **failing** its own meaning (*qualified but out-ranked*), since nothing out-ranks
an offer whose reward has nothing to land on. The answer moves; the definition does not, the same
argument that made 1.3 a minor. The one place a v1.11 console behaves differently against a v1.12
server is that it no longer sees `isReady: true`, so it draws the shortfall as an ordinary actionable
card instead of *already counted* — and that is the **safe** direction: an actionable card states a
fact about the basket, where *already counted — a better offer applied* told the agent a discount had
landed when none had. (A coupon-gated shortfall a v1.11 console still draws as *needs a coupon*, which
is what it draws today; the major buys nothing it does not already have.) No money is mis-rendered, so
the hard stop would buy nothing and cost a re-baseline of every capture. Ships server-first, as §9
requires.

**Why 1.10 and not 2.0.** Four new fields, one new verb, one new code - nothing frozen moves. The
one place a v1.9 client is genuinely wrong is the fourth `prereq.kind`: it does not know `coupon`,
and `guidance-view`'s existing rule for an unrecognised kind is to say nothing about the prerequisite
rather than to guess - so it degrades to a card with no *add N more* phrase, which is the safe
direction. It would still render the card as actionable and let the agent press Add, which is the
defect; but that is what a v1.9 client does **today**, so the major buys nothing it does not already
have and costs a re-baseline of every capture. The fix ships server-first, as section 9 requires.

**Why 1.6 and 1.7 are not 2.0.** Nothing frozen moves. Each is one new read, one new result shape,
and at most one new capability — a v1.5 client that has never heard of `priceCheck` or
`stockElsewhere` renders exactly what it renders today.
The one thing that *looks* like a meaning change is the relationship between `estimatePriceExVat` and
this number, and it is not one: §3.4 rule 2 keeps both, in different places, saying different things.
The estimate does not become truth and truth does not move onto the row.

**Why 1.4 and not 2.0.** Every part of 155 is a new field, verb, capability or code; nothing frozen
changes meaning. A v1.3 client that ignores all of it renders an order without saying how it will be
paid — wrong, but not *mis-rendered money*, which is the hazard the hard stop exists for. The one
value that would genuinely break a client is `Receivable`, and it is reserved and refused rather than
emitted, which is why naming it now is cheaper than a major later. Same reasoning as 1.1 and 1.3.

**Why 1.3 and not 2.0.** 175 was raised expecting a major, on the reading that *"items are refused
until a caller and a store exist"* changes what `canAddItem` **means**. It does not. §2's own
definition of `capabilities` is *"what the server will accept right now"* — the **answer** moved, the
**definition** did not, and a definition whose answer is not allowed to change is a constant, not a
capability. A v1.2 client that reads `canAddItem` — as §2's *"advisory-but-authoritative"* rule
already requires it to — is correct on the first response with no change at all; one that ignores it
gets `STORE_NOT_CHOSEN`, which is §7's typed refusal doing exactly its job. The two new `plantSource`
values are the one place a v1.2 client is genuinely wrong, and it is wrong the *safe* way: it fails
to draw the derived parenthetical on a store nobody chose, which is the bug 175 exists to fix, not a
new one. No money is mis-rendered, so the major's client hard stop would buy nothing and cost a
re-baseline of all nine captures. Same reasoning that made 154 a 1.1. Dated here anyway, because the
reasoning is the part worth keeping.

**Why 1.1 and not 2.0.** 154 was raised expecting a major: *"address optional, store chosen not
derived, no delivery fee"* reads like three changed meanings. Checked against the frozen text, none
of them is. `address` was **already** nullable (§2: *"null until `setAddress`"*). §5.1 **already**
defines `setStore` as an explicit operator override, so a chosen store was never outside the
contract. `submitBlockers` was **already** a varying list, and `totals.deliveryFee.amount` a varying
amount. Every v1.1 change is a **new** field, verb or capability, and a v1.0 client that ignores all
three — as §9 requires it to — renders a pickup order as a delivery order with no address and no
slot, which is wrong but is not *mis-rendered money*, the hazard the hard stop exists to prevent.
So the major's client hard stop would buy nothing and cost a re-baseline of all eight fixtures.
Recorded here as a dated amendment anyway, though §9 asks for one only on a major, because the
reasoning is the part worth keeping.

---

## 11. Fixtures

Nine scenarios, committed beside this document. **They are CAPTURES** (857, 2026-07-28), no longer
hand-authored: each opens with a `_capture` provenance block — the 098 pattern — and was taken off
the real `CallCenterWeb/*` handlers running against a live store DB and the real pricing engine, with
the response produced by ASP.NET Core's own result execution so the status code and the JSON bytes
are the wire's. The `_contract.provisional` flag is gone.

⚠ **Fixtures 10 and 11 are owed, not written.** They are specified here and captured — never
hand-authored — when the server side that produces them lands
([871](C:\Work\DMSCO\BackOffice\.issues\871-cc-opening-gate-and-plant-source.md)). A hand-authored
file beside nine captures would be indistinguishable from a capture and is exactly what 177 found
costs two client defects.

| File | Scenario |
|---|---|
| [`01-open-empty.json`](01-open-empty.json) | `open` on a clean agent — the empty basket every other fixture starts from |
| [`02-two-lines-priced.json`](02-two-lines-priced.json) | Two priced lines, a fired promotion, a delivery fee, full header |
| [`03-near-miss-buy-side.json`](03-near-miss-buy-side.json) | A near-miss inline and its on-demand `resolvePrereq` — which currently 404s (859) |
| [`04-below-atp-confirm.json`](04-below-atp-confirm.json) | `addItem` → `pendingConfirmation: belowAtp`; the commit leg is a no-op (858) |
| [`05-rebind-preview.json`](05-rebind-preview.json) | `setStore` → `pendingConfirmation: storeChange` with a full diff; the commit leg is a no-op (858) |
| [`06-rebind-refused.json`](06-rebind-refused.json) | The atomic `REBIND_REFUSED` with `unpriceableLines[]` |
| [`07-submit-already-submitted.json`](07-submit-already-submitted.json) | The first submit success, and the `SESSION_CLOSED` a retry currently gets instead of §8.3's replay success (860) |
| [`08-session-busy.json`](08-session-busy.json) | `SESSION_BUSY` (a real held claim), the `replayed: true` retry, the stale tab, and the second `open` |
| [`09-fulfilment-flip.json`](09-fulfilment-flip.json) | v1.1 — `setFulfilment` to `PickInStore` on a basket with lines: plant unchanged, no confirmation, address retained but header-absent, slot cleared, fee to 0 |

| [`11-payment-type.json`](11-payment-type.json) | **v1.4** — the collection axis: `open` answering `paymentType: "CashOnDelivery"` with `paymentTypeForcedReason: null` and `canChangePaymentType: true`, `setPaymentType` to `Online` and back with the plant, the lines, the totals and the delivery fee **all unchanged**, all four `deliveryType` × `paymentType` combinations round-tripping, and `Receivable` refused with `PAYMENT_TYPE_INVALID` |
| [`16-order-type.json`](16-order-type.json) | **v1.15** — the order type: `open` answering `orderType: "Ordinary"` with all three offered; an order with a fired 1+1 and a coupon switched to `Wasfaty` (no fired promotion, the coupon in `removed.coupons`), `applyCoupon` refused before the redeem, the resume keeping `Wasfaty`, `Nphies` refused `ORDER_TYPE_NOT_OFFERED` on a seat whose OMS list holds no `NPHS`, and `Ordinary` again firing the 1+1 with `removed` empty |
| [`17-active-prescription.json`](17-active-prescription.json) | **v1.15** — the duplicate prescription: a second Wasfaty order for a prescription OMS already holds open answering `outcome: "pendingConfirmation"` with `pendingConfirmation.kind: "activePrescription"` naming the open order, the old token refused `CONFIRM_TOKEN_STALE` once the basket moved, and the fresh token minting the order |
| [`10-opening-gate.json`](10-opening-gate.json) | **v1.3** — the gate: `open` refusing an `addItem`, `attachCustomer` leaving it shut on `STORE_NOT_CHOSEN`, `setAddress` opening it, and the pickup `setStore`-confirm advancing `plantSource` to `chosenForPickup` with no confirmation raised |

🚩 **v1.3 makes captures 01 and 09 go red, correctly.** `01-open-empty.json` ships
`canAddItem: true` on an order with `customer: null` and `plantSource: "operatorOverride"` — both are
now wrong answers, and the diff that fails is the gate working. They are **re-captured, not edited**
(`CC_CONTRACT_CAPTURE=1`, §11's rule) once BackOffice
[871](C:\Work\DMSCO\BackOffice\.issues\871-cc-opening-gate-and-plant-source.md) lands; the captures
follow the server, never the other way round. Until then `01` and `09` are the same honest-fixture
situation as `03`/`04`/`05`/`07`: they record what the server really answers.

Fixture 09 exists because the other eight are **all delivery-path**. Nothing in 01–08 would catch a
server that raised a `storeChange` confirm on the flip, or one that cleared the retained address —
the two ways [§2.2](#22-deliverytype--the-fulfilment-axis-v11) is most likely to be implemented wrong.

### What the capture changed, and what it found

`CcContractFixtureTests` (BackOffice, `Pricing/SIS.Pricing.Tests/Pos/CcContract/`) drives all nine
against the real handlers and then **diffs** them: every key at every depth and the JSON kind of every
leaf, so a renamed or dropped field is red. Re-capturing is opt-in (`CC_CONTRACT_CAPTURE=1`) so it
cannot happen by accident — the file is a gate, not a snapshot that re-blesses itself. Values that
move between runs (ids, timestamps, prices, tokens) are not diffed; each scenario asserts the values
that ARE contract explicitly. Customer identity is replaced by stable placeholders on the way out, so
the standing "no real identity in any fixture" rule holds against a live database.

Three fixtures record a leg the server **cannot currently reach**, captured as it really answers
rather than as the contract promises — an honest fixture that goes red the day the fix lands:

| Fixture | Leg | Blocked by |
|---|---|---|
| `03` | `resolvePrereq` answers **404**: `nearMisses[].offerId` is blank, and §3.3 addresses an offer by exactly that field (fixed in v1.14, BackOffice 859; re-capture owed) | [859](C:\Work\DMSCO\BackOffice\.issues\859-near-miss-offer-id-is-blank.md) |
| `04`, `05` | The **commit** half of both two-phase verbs is a no-op: the ask's own claim advances the engine version past the ledger's reservation, so the confirming retry (same `requestId`, as §0 law 3 requires) resolves as "already applied" and never touches the engine | [858](C:\Work\DMSCO\BackOffice\.issues\858-confirm-retry-swallowed-as-replay.md) |
| `07` | The retry gets `SESSION_CLOSED`, not §8.3's `alreadySubmitted` success — the session's liveness gate refuses before the once-only path runs, so a client that lost the first response cannot recover the `documentNo` | [860](C:\Work\DMSCO\BackOffice\.issues\860-already-submitted-replay-unreachable.md) |

Two defects the capture found were **fixed** in the same pass and are not visible as divergences: the
submit sent the POS engine's document-type id where the OMS catalogue needs `CLCN` (every submit died
as `SUBMIT_UNAVAILABLE`), and `setFulfilment` answered with the PRE-flip `deliveryFee` / `payable`
because the projection ran before the sidecar patch. A third, the shipping short address being filled
from the customer's second street line, is carried as
[861](C:\Work\DMSCO\BackOffice\.issues\861-web-cc-short-address-filled-from-street2.md).

Also confirmed as **expected, not drift**: `lines[].uomOptions` ships empty in phase 1 (`changeUom`
works; only the picker is missing), `nearMisses[].skipReason` can never be `NOT_DISCOVERED` until
buy-side BBY discovery lands (855), and `atpAtScan.known` is `false` wherever no stock service is
reachable — `null` is an honest answer the console renders differently from `0` (287).

Wiring them into `src/features/callcenter/__fixtures__/payloads.ts` is build work for `/implement`,
following the 098 pattern — imported from `.issues/assets/`, test-only, never in the bundle.
