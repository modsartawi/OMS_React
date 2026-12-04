/**
 * The Organisation and Store duty grants (BackOffice spec 4456, `OrganisationGrants.cs`; oms 1001-1005), read off the
 * one permissions answer — never off an access probe. In `@/core/` because both features (the hierarchy board and the
 * duty page) and the menu read them, and a feature may never import another.
 */
import type { Permissions } from '@/core/permissions'

/** `Organisation:03` — the board's menu leaf and its `ScreenGate`. Every org role holds it. */
export const canViewOrganisation = (p: Permissions): boolean => p.has('Organisation:03')

/** `Organisation:02` — the head-office commands. The board's own `readOnly` flag is its server twin. */
export const canEditOrganisation = (p: Permissions): boolean => p.has('Organisation:02')

/** `StoreDuty:03` — the duty page's menu leaf and its `ScreenGate`; also every proposal and decision door. */
export const canViewStoreDuty = (p: Permissions): boolean => p.has('StoreDuty:03')

/** `StoreDuty:02` — the duty administrator: direct write and end, calendar periods, chain settings, Administration. */
export const isDutyAdministrator = (p: Permissions): boolean => p.has('StoreDuty:02')

/** `StoreCard:03` (BackOffice spec 4682, `StoreCardGrants.cs`) — the store card's menu leaf and `ScreenGate`; every org role and the card editor. */
export const canViewStoreCard = (p: Permissions): boolean => p.has('StoreCard:03')

/** `StoreCard:02` — the card editor (`STORE_CARD_EDITOR`): saves a card. Without it the card is read-only. */
export const canEditStoreCard = (p: Permissions): boolean => p.has('StoreCard:02')
