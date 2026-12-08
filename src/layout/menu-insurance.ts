import { Route, Waypoints } from 'lucide-react'
// 924 · icons
import { FileClock, SlidersHorizontal } from 'lucide-react'
// 922 · the pattern screens' OWN grants (BackOffice 4053's seed, `InsurancePattern:03`; the feature's `access` module is the one reading)
import { canOpenPatternCases } from '@/features/insurance/patterns/access'
// 924 · the manager's grant (BackOffice 4055's seed, `InsurancePattern:01`): the settings and the reveal log
import { canManagePatterns } from '@/features/insurance/patterns/access'
// 4569 · Bupa Care Connect (BackOffice spec 4563; 4568's seed `CareConnectSupport:03` view, `:01` manage)
import { Stethoscope, Timer } from 'lucide-react'
import { canManageCareConnect, canViewCareConnect } from '@/features/insurance/care-connect/access'
// 4567 · Tawuniya referrals (BackOffice spec 4563; 4564's seed `InsuranceReferralSupport:03` view, `:06` act)
import { HandHelping } from 'lucide-react'
import { canViewReferrals } from '@/features/insurance/referrals/access'
// 4605 · My exports for the two consoles' Export month… files (BackOffice spec 4314's rail)
// 1012 · Insurance invoices (BackOffice spec 4649; 4650's seed `InsuranceInvoiceLookup:03` view only)
import { FileSearch } from 'lucide-react'
import { canViewInsuranceInvoices } from '@/features/insurance/invoices/access'
// 1060 · Insurance invoice cancellation (BackOffice spec 4960; `InsuranceCancellation:01|02|03`, `InsuranceCancellationReasons:02`)
import { ChartColumn, FileX, ListOrdered, ListTodo } from 'lucide-react'
import {
  canAnswerCancellation,
  canMaintainCancellationReasons,
  canOpenStoreCancellation,
  canReadCancellation,
} from '@/features/insurance/cancellation/access'
import { IC_FIGURES_PATH, IC_PATH, IC_REASONS_PATH, IC_TEAM_PATH } from '@/features/insurance/cancellation/paths'
// Type-only: `menu-model` imports this module, so a value import would be a cycle.
import type { ShellMenuItem } from './menu-model'

/**
 * The Insurance nav group (oms 922, BackOffice spec 4050): `/insurance/*` is a new URL prefix and a new nav group, placed
 * once in `menu-model.ts` beside Insurance rules. Every label lives in `insurance-patterns` (the area's one feature holds
 * the area's words, `menu.*`).
 *
 * Each leaf is gated on its own predicate of the one permissions answer (oms 914) — 🚩 FAILS CLOSED, and the group drops
 * when no leaf is visible. Each page stands behind its own `ScreenGate` reading the same predicate.
 *
 * ⚠️ To keep parallel slices merge-clean: add your leaf under YOUR ticket's slot comment only.
 */
export const INSURANCE_MENU: ShellMenuItem = {
  labelKey: 'insurance-patterns:menu.group',
  icon: Waypoints,
  items: [
    // 922 · Pattern cases (`menu.cases`, `/insurance/patterns`; a case's screen `/insurance/patterns/:caseNumber` lights it)
    {
      labelKey: 'insurance-patterns:menu.cases',
      icon: Route,
      routerLink: '/insurance/patterns',
      requires: canOpenPatternCases,
    },

    // 924 · Pattern settings (`menu.settings`, `/insurance/patterns/settings`, `requires: canManagePatterns`). A static
    // leaf under `/insurance/patterns` is matched more specifically than the cases leaf, so it lights on its own.
    {
      labelKey: 'insurance-patterns:menu.settings',
      icon: SlidersHorizontal,
      routerLink: '/insurance/patterns/settings',
      requires: canManagePatterns,
    },

    // 924 · Reveal log (`menu.reveals`, `/insurance/patterns/reveals`, `requires: canManagePatterns`)
    {
      labelKey: 'insurance-patterns:menu.reveals',
      icon: FileClock,
      routerLink: '/insurance/patterns/reveals',
      requires: canManagePatterns,
    },

    // 4567 · Tawuniya referrals (`insurance-referrals:menu.referrals`, `/insurance/referrals`; a case lights it). The View
    // key opens it; the acts need Act on the page.
    {
      labelKey: 'insurance-referrals:menu.referrals',
      icon: HandHelping,
      routerLink: '/insurance/referrals',
      requires: canViewReferrals,
    },

    // 4569 · Bupa Care Connect (`care-connect:menu.careConnect`, `/insurance/care-connect`; a case lights it). Read-only.
    {
      labelKey: 'care-connect:menu.careConnect',
      icon: Stethoscope,
      routerLink: '/insurance/care-connect',
      requires: canViewCareConnect,
    },

    // 4569 · Care Connect settings (`care-connect:menu.settings`, the aging days; the manager's grant only)
    {
      labelKey: 'care-connect:menu.settings',
      icon: Timer,
      routerLink: '/insurance/care-connect/settings',
      requires: canManageCareConnect,
    },

    // 1012 · Insurance invoices (`insurance-invoices:menu.invoices`, `/insurance/invoices`). Read-only.
    {
      labelKey: 'insurance-invoices:menu.invoices',
      icon: FileSearch,
      routerLink: '/insurance/invoices',
      requires: canViewInsuranceInvoices,
    },

    // 1060 · Insurance invoice cancellation — the store's requests (its prefix: a new one and one request light it), the insurance
    // team's list, the figures and the reasons, each on its own predicate.
    {
      labelKey: 'insurance-cancellation:menu.store',
      icon: FileX,
      routerLink: IC_PATH,
      requires: canOpenStoreCancellation,
    },
    {
      labelKey: 'insurance-cancellation:menu.team',
      icon: ListTodo,
      routerLink: IC_TEAM_PATH,
      requires: canAnswerCancellation,
    },
    {
      labelKey: 'insurance-cancellation:menu.figures',
      icon: ChartColumn,
      routerLink: IC_FIGURES_PATH,
      requires: canReadCancellation,
    },
    {
      labelKey: 'insurance-cancellation:menu.reasons',
      icon: ListOrdered,
      routerLink: IC_REASONS_PATH,
      requires: canMaintainCancellationReasons,
    },
  ],
}
