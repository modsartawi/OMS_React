import type { DutyQuery } from './tabs'

/**
 * What every duty tab receives from the page shell (F for oms 1003-1005). A tab switches the page (another tab, or
 * another store) through `navigate`, which writes `?tab=` / `?store=`; cross-tab data goes through `./duty-store`.
 */
export interface DutyTabProps {
  /** The picked store (`?store=`); null = none picked. */
  storeCode: string | null
  /** `isDutyAdministrator` on the one permissions answer. */
  isAdmin: boolean
  /** Change the open tab and/or the picked store; a key left out keeps its value. */
  navigate: (change: Partial<DutyQuery>) => void
}
