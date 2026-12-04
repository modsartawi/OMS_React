/**
 * Layout B of the POS transaction console (ticket 1013, BackOffice spec 4695; the owner's choice from the prototype): a
 * three-column workbench — the connected rail at the start, the header card and tabs in the centre, the till's audit
 * timeline pinned at the end. Below 1280 px the end column folds into an **Audit** tab. Pure; the page measures.
 *
 * 1014 adds its tabs (Returns, Insurance, Receipt, Integrations, Raw behind `canSeeRaw`) to `CONSOLE_TABS` and to
 * `consoleTabs`, before Audit; this slice's four are the ones the 4696 door already serves.
 */

/** The width at which the timeline column is shown beside the centre; narrower, it is a tab. */
export const FOLD_BELOW_PX = 1280

export interface ConsoleLayout {
  /** Where the audit timeline sits: its own end column, or a tab in the centre. */
  timeline: 'column' | 'tab'
}

export const consoleLayout = (width: number): ConsoleLayout => ({ timeline: width >= FOLD_BELOW_PX ? 'column' : 'tab' })

export const CONSOLE_TABS = ['overview', 'lines', 'conditions', 'tenders', 'audit'] as const
export type ConsoleTab = (typeof CONSOLE_TABS)[number]

/** The tabs this screen offers, in order. */
export function consoleTabs(layout: ConsoleLayout): ConsoleTab[] {
  return CONSOLE_TABS.filter((tab) => (tab === 'audit' ? layout.timeline === 'tab' : true))
}

/** The address's tab when the screen offers it; otherwise the first. */
export function resolveTab(raw: string | null, tabs: readonly ConsoleTab[]): ConsoleTab {
  return raw !== null && (tabs as readonly string[]).includes(raw) ? (raw as ConsoleTab) : tabs[0]
}
