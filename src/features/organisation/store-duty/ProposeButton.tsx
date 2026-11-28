import type { DutyDraftWeek } from './duty-store'

/**
 * SLOT owned by oms 1004 — F stubs it as nothing. 1004 renders "Propose this change…" here and opens its
 * `ProposeDialog` with the editor's week (`draft`, null = the editor holds no change yet: disabled). Mounted by
 * `StoreTab` in the week editor's footer; keep the props.
 */
export interface ProposeButtonProps {
  storeCode: string
  draft: DutyDraftWeek | null
}

export default function ProposeButton(_props: ProposeButtonProps) {
  return null
}
