---
status: open
spec: BackOffice 5164
blocked-by: BackOffice 5169
---

# 1089 — The /pos/ app opens on a paired seat, signs in, and locks after 10 minutes

Spec: BackOffice 5164 (`.issues/5164-browser-pos-first-version-cash-sale-spec.md` in BackOffice). Map: BackOffice 5154.

## What to build

A third app in oms-react at `/pos/`, built like Mini POS: its own entry, router and en/ar i18n, no OMS shell, and
no back-office code. It shares `@/core`, the tokens, the right-to-left rules, the lint and the build.

- **Cookies only:** nothing in `localStorage` or `sessionStorage`, and no build-time key. The service worker never
  answers an API call from cache.
- **The API client** sends every changing command from an ordered queue, each with a fresh `requestId`. It retries a
  `SESSION_BUSY` after `retryAfterMs`, and a lost answer with the same `requestId`. A failed command shows Retry.
- **Screens:** pairing (one code field); sign-in (employee id, password, TOTP); the lock screen after 10 minutes
  idle.
- **Languages:** English and Arabic with right-to-left mirroring through logical CSS properties, and Western digits.
  Sign-in fits with no page scroll at 1024 x 768, 800 x 600, 1024 x 600, 1280 x 800, 800 x 1280 and 600 x 960.

## Spine reach

UI / web client

## Proof (→ `tdd` red-green cycles)

- [ ] `queue: commands run in order, one at a time` · Vitest
- [ ] `queue: SESSION_BUSY is retried after retryAfterMs` · Vitest
- [ ] `queue: a lost answer is retried with the same requestId` · Vitest
- [ ] `no storage writes` — fails if anything touches localStorage or sessionStorage · Vitest
- [ ] `sign-in fits every target size in en and ar` · Vitest + layout check
- [ ] `idle 10 minutes shows the lock screen` · Vitest

## Boundaries

New app entry; no change to the OMS or Mini POS apps.

## Done when

A paired seat signs in against a dev SIS.Api and locks after idle, in both languages.

## Blocked by

BackOffice 5169 (sign-in), which needs 5168 (pairing)
