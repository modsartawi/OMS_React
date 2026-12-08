import { ClipboardCheck, MapPinned } from 'lucide-react'
// Field visits' grant (BackOffice spec 4966 / 4967 seed: visit `FieldVisits:01`) and the switch's door (Access).
import { canVisitStores, FIELD_VISIT_OFFER } from '@/core/field-visits/access'
import { FV_VISIT_PATH } from '@/core/field-visits/routes'
// Type-only: `menu-model` imports this module, so a value import would be a cycle.
import type { ShellMenuItem } from './menu-model'

/**
 * The Field visits nav group (BackOffice spec 4966): `/field-visits/*` is a new URL prefix and a new nav group, placed once
 * in `menu-model.ts`. Labels live in `field-visits` (`menu.*`). Oms 1061: the phone's visit; 1062 adds the desktop pages.
 *
 * 🚩 The visit leaf is gated by the grant AND `offered` by `GET FieldVisits/Access` (the switch is not a grant: while
 * `FieldVisits:Enabled` is off the door is absent, and the leaf with it). Fails closed; the group drops when no leaf shows.
 */
export const FIELD_VISITS_MENU: ShellMenuItem = {
  labelKey: 'field-visits:menu.group',
  icon: MapPinned,
  items: [
    // oms 1061 · Visit a store (`/field-visits/visit`) and one visit (`/field-visits/visit/:id`). `FieldVisits:01` + Access.
    {
      labelKey: 'field-visits:menu.visit',
      icon: ClipboardCheck,
      routerLink: FV_VISIT_PATH,
      activePrefix: FV_VISIT_PATH,
      requires: canVisitStores,
      offered: FIELD_VISIT_OFFER,
    },
  ],
}
