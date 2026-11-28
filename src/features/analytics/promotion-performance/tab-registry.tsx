import type { ComponentType } from 'react'
import type { PpTab } from '@/core/promotion-performance-routes'
import RunsTab from './RunsTab'
import type { PpTabProps } from './tabs'

/**
 * 🔀 The Promotion performance page's tab panels (BackOffice spec 4504, 4447 decision 2) — the ONE place a reading's tab
 * is plugged in. A tab whose ticket has not landed has no panel (`null`): the strip shows it greyed and never opens it.
 * The Uplift tab is ticket 4511: it sets its panel here, nothing else (its teal is already in `./ReadingTabs`).
 */
export const PP_TAB_PANELS: Readonly<Record<PpTab, ComponentType<PpTabProps> | null>> = {
  uplift: null, // 4511
  runs: RunsTab, // 4513
}

export const ppTabBuilt = (tab: PpTab): boolean => PP_TAB_PANELS[tab] !== null
