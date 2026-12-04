---
status: open
spec: E:\Projects\BackOffice\.issues\4715-masters-on-the-web-item-lists-blocks-uplifts-and-cover-settings-with-approval-spec.md
blocked-by: BackOffice 4730, 4731, 4734
---

# 1033: Demand planning: change requests with their effect, approved or refused, and measured

Spec: BackOffice 4715, "Masters on the web: item lists, blocks, uplifts and cover settings, with approval".

Prototype of the screens (sample figures, layout only): https://claude.ai/artifact/1v1q5NPaoFbijTrKDBDA6C

## What to build

The list of change requests in tabs: waiting, approved, refused, measured. A row: number, the change, where, the period, the effect on the next order, who asked. Opening a request shows its reason and its effect: units added or removed, value at cost, stores that order more, stores unchanged, how much the warehouse can cover, and the day the effect was computed, with "compute again". Approve, or refuse with a reason. The measured tab shows sales and days of stock against peer stores and the reading.

The routes come from: BackOffice 4730 (Change requests), 4731 (The effect) and 4734 (Measured after eight weeks).

## Proof

- [ ] The page is hidden without the view grant
- [ ] Approve and refuse are shown only with the approve grant of that kind, and never to the author
- [ ] While the effect is being computed the page says so and polls; a failed computation says why
- [ ] A refusal cannot be sent without a reason
- [ ] A request decided by someone else while the page is open is shown as decided, not approved twice
- [ ] Arabic and English, right to left
- [ ] No hard-coded text; both locale files carry every label

## Done when

The page works against a local SIS.Api with the switches on, and the boxes are ticked.
