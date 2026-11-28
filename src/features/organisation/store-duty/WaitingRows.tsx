/**
 * SLOT owned by oms 1004 — F stubs it as nothing. 1004 renders the store's waiting proposals here (dashed rows,
 * "waiting for …", Withdraw, "Start a change from this"), from `StoreDutyWeb/Proposals/Waiting`. Mounted by
 * `StoreTab` inside the rosters table; keep the props.
 */
export interface WaitingRowsProps {
  storeCode: string
}

export default function WaitingRows(_props: WaitingRowsProps) {
  return null
}
