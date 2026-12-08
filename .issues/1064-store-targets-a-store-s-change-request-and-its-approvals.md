---
status: open
spec: E:\Projects\BackOffice\.issues\4974-store-targets-in-the-back-office-the-month-s-targets-are-loaded-compared-and-published-to-spec.md
blocked-by: BackOffice 4978
---

# 1064: Store targets: a store's change request and its approvals

Spec: BackOffice 4974, "Store targets".

## What to build

For a store: 'Ask for a change' with month, period, reason, note and file, and the store's requests with where each stands and who has it. For a supervisor and an area manager: the requests waiting for them, each to approve or refuse with a note. For the target owner: the approved requests, each to answer with a correction or to decline with a reason; and the reasons list with 'needs a file'.

## Proof

- [ ] A reason that needs a file refuses the request without one, in words
- [ ] The approve buttons are absent for a store outside the reader's reach
- [ ] A request shows its steps with who and when
- [ ] A refused request shows the refusal's note to the store
- [ ] Arabic and English, right to left
- [ ] No hard-coded text; both locale files carry every label

## Done when

The pages work against a local SIS.Api with the switches on, and the boxes are ticked.
