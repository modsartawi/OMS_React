/**
 * SLOT owned by oms 1004 — F stubs it as nothing. 1004 renders the "show waiting proposals" toggle here; it writes
 * `useDutyStore().setPreviewWaiting`, and 1003's resulting hours read `previewWaiting` and pass the calendar through
 * `previewOverlay` (`./preview-overlay`). Mounted by `StoreTab` beside the resulting hours; keep the props.
 */
export interface PreviewToggleProps {
  storeCode: string
}

export default function PreviewToggle(_props: PreviewToggleProps) {
  return null
}
