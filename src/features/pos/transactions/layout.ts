/**
 * Layout B of the POS transaction console (ticket 1013, BackOffice spec 4695; the owner's choice from the prototype): a
 * three-column workbench — the connected rail at the start, the header card and tabs in the centre, the till's audit
 * timeline pinned at the end. Below 1280 px the end column folds into an **Audit** tab. Pure; the page measures.
 *
 * Ticket 1014 adds Returns, Insurance (only when insured), Receipt, Integrations and Raw (only with `canSeeRaw`), before
 * Audit.
 */

/** The width at which the timeline column is shown beside the centre; narrower, it is a tab. */
export const FOLD_BELOW_PX = 1280

export interface ConsoleLayout {
  /** Where the audit timeline sits: its own end column, or a tab in the centre. */
  timeline: 'column' | 'tab'
}

export const consoleLayout = (width: number): ConsoleLayout => ({ timeline: width >= FOLD_BELOW_PX ? 'column' : 'tab' })

export const CONSOLE_TABS = ['overview', 'lines', 'conditions', 'tenders', 'returns', 'insurance', 'receipt', 'integrations', 'raw', 'audit'] as const
export type ConsoleTab = (typeof CONSOLE_TABS)[number]

/** What the tab strip depends on besides the width (ticket 1014). */
export interface TabOptions {
  /** The transaction carries an insurance claim: the Insurance tab is shown only then. */
  insured: boolean
  /** `PosTransactionConsole:06` (`./access` `canSeeRaw`): the Raw tab is shown only then. The door refuses regardless. */
  canSeeRaw: boolean
}

/** The tabs this screen offers, in order. */
export function consoleTabs(layout: ConsoleLayout, options: TabOptions): ConsoleTab[] {
  return CONSOLE_TABS.filter((tab) => {
    if (tab === 'audit') return layout.timeline === 'tab'
    if (tab === 'insurance') return options.insured
    if (tab === 'raw') return options.canSeeRaw
    return true
  })
}

/** The address's tab when the screen offers it; otherwise the first. */
export function resolveTab(raw: string | null, tabs: readonly ConsoleTab[]): ConsoleTab {
  return raw !== null && (tabs as readonly string[]).includes(raw) ? (raw as ConsoleTab) : tabs[0]
}
