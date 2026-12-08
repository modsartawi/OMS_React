---
status: open
spec: E:\Projects\BackOffice\.issues\4966-field-visits-in-the-back-office-a-supervisor-visits-a-store-on-a-phone-scores-the-checklis-spec.md
blocked-by: BackOffice 4967, 4968, 4969, 4970
---

# 1061: A field visit on a phone: start, score section by section, findings, photos, end

Spec: BackOffice 4966, "Field visits".

## What to build

Phone first. 'Start a visit' offers the visitor's stores, with today's planned ones first. The visit opens on the store's open points (close or keep), then the checklist one section per screen: each item is its wording and four large score buttons (0, 1, 3, 5); a score below 5 opens a finding box and a photo button; compulsory items are marked; a bar shows progress. Staff present, objective and notes on a last screen. 'End visit' shows what is still unanswered, then the score. Every tap is saved; a failed save is shown and retried.

## Proof

- [ ] Usable with one thumb at 360 px wide with no sideways scroll
- [ ] A compulsory item left unanswered is named when ending
- [ ] A score below the maximum cannot be left without a finding
- [ ] A lost connection shows the unsaved answers and retries
- [ ] A photo is resized before upload
- [ ] The visit of yesterday cannot be edited
- [ ] Arabic and English, right to left
- [ ] No hard-coded text; both locale files carry every label

## Done when

The pages work against a local SIS.Api with the switches on, and the boxes are ticked.
