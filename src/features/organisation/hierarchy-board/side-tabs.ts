/**
 * The side panel's tabs (ticket 1001), pure. The editor sees all five, in the spec's order; a manager or viewer
 * (`board.readOnly`) sees Planned and People only — the other three are head office's work lists.
 */
export const SIDE_TABS = ['unplaced', 'holderLeft', 'noLogin', 'planned', 'people'] as const
export type SideTab = (typeof SIDE_TABS)[number]

const READ_ONLY_TABS: readonly SideTab[] = ['planned', 'people']

export function sideTabsFor(readOnly: boolean): SideTab[] {
  return readOnly ? [...READ_ONLY_TABS] : [...SIDE_TABS]
}

/** The requested tab when it is visible, else the first visible one. */
export function openSideTab(requested: SideTab | null, visible: readonly SideTab[]): SideTab {
  return requested && visible.includes(requested) ? requested : visible[0]
}
