---
status: open
spec: E:\Projects\BackOffice\.issues\4716-the-other-order-types-on-the-same-release-path-spec.md
blocked-by: BackOffice 4743
---

# 1038: Demand planning: a store's urgent request, and the planner's list of them

Spec: BackOffice 4716, "The other order types on the same release path".

Prototype of the screens (sample figures, layout only): https://claude.ai/artifact/1v1q5NPaoFbijTrKDBDA6C

## What to build

Two pages. For a store user: raise a request (item, quantity, a reason from the list), with the number left this week, and the store's own requests with their answer and expected day. For the planner: the requests to answer today, each with the store's stock, its last order of the item and how far it got, what is on its way, and the warehouse's stock; approve, reduce or refuse with a reason; a tab of the answered ones.

The routes come from: BackOffice 4743 (A store raises an urgent request).

## Proof

- [ ] The page is hidden without the view grant
- [ ] A store user sees only their own store, and never the planner's list
- [ ] At the weekly limit the form is closed and says when it opens again
- [ ] A refusal cannot be sent without a reason
- [ ] A request answered by another planner while the page is open is shown as answered
- [ ] Arabic and English, right to left
- [ ] No hard-coded text; both locale files carry every label

## Done when

The page works against a local SIS.Api with the switches on, and the boxes are ticked.
