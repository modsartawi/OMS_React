import { CalendarDays, ClipboardCheck, ListChecks, MapPinned, Store } from 'lucide-react'
// Field visits' grant (BackOffice spec 4966 / 4967 seed: visit `FieldVisits:01`) and the switch's door (Access).
import {
  canMaintainFieldVisitChecklist,
  canOpenFieldVisitPlan,
  canViewFieldVisits,
  canVisitStores,
  FIELD_VISIT_CHECKLIST_OFFER,
  FIELD_VISIT_OFFER,
  FIELD_VISIT_PLAN_OFFER,
  FIELD_VISIT_VIEW_OFFER,
} from '@/core/field-visits/access'
import { FV_CHECKLIST_PATH, FV_PLAN_PATH, FV_READS_PATH, FV_STORE_PATH, FV_VISIT_PATH } from '@/core/field-visits/routes'
// Type-only: `menu-model` imports this module, so a value import would be a cycle.
import type { ShellMenuItem } from './menu-model'

/**
 * The Field visits nav group (BackOffice spec 4966): `/field-visits/*` is a new URL prefix and a new nav group, placed once
 * in `menu-model.ts`. Labels live in `field-visits` (`menu.*`). Oms 1061: the phone's visit; oms 1062: the plan, an area, a store and the checklist.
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
    // oms 1062 · the desktop pages, each gated by its grant AND offered while Access answers and says so.
    {
      labelKey: 'field-visits:menu.plan',
      icon: CalendarDays,
      routerLink: FV_PLAN_PATH,
      activePrefix: FV_PLAN_PATH,
      requires: canOpenFieldVisitPlan,
      offered: FIELD_VISIT_PLAN_OFFER,
    },
    {
      labelKey: 'field-visits:menu.area',
      icon: MapPinned,
      routerLink: FV_READS_PATH,
      activePrefix: FV_READS_PATH,
      requires: canViewFieldVisits,
      offered: FIELD_VISIT_VIEW_OFFER,
    },
    {
      labelKey: 'field-visits:menu.store',
      icon: Store,
      routerLink: FV_STORE_PATH,
      activePrefix: FV_STORE_PATH,
      requires: canViewFieldVisits,
      offered: FIELD_VISIT_VIEW_OFFER,
    },
    {
      labelKey: 'field-visits:menu.checklist',
      icon: ListChecks,
      routerLink: FV_CHECKLIST_PATH,
      activePrefix: FV_CHECKLIST_PATH,
      requires: canMaintainFieldVisitChecklist,
      offered: FIELD_VISIT_CHECKLIST_OFFER,
    },
  ],
}
