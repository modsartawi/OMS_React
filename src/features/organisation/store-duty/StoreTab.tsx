import { useTranslation } from 'react-i18next'
import ProposeButton from './ProposeButton'
import PreviewToggle from './PreviewToggle'
import WaitingRows from './WaitingRows'
import { useDutyStore } from './duty-store'
import type { DutyTabProps } from './tab-props'

/**
 * The Store tab — F's stub; oms 1003 replaces the body (store list, header, rosters table, week editor, resulting
 * hours, history, direct write).
 *
 * The three SLOTS stay mounted where 1003 puts them, so 1004 fills its own files and never edits this one:
 * - `<WaitingRows storeCode>` inside the rosters table (1004: the dashed waiting proposals);
 * - `<ProposeButton storeCode draft>` in the week editor's footer (1004: "Propose this change…");
 * - `<PreviewToggle storeCode>` beside the resulting hours (1004: writes `duty-store.previewWaiting`).
 */
export default function StoreTab({ storeCode }: DutyTabProps) {
  const { t } = useTranslation('store-duty')
  const draft = useDutyStore((s) => s.draft)
  return (
    <section className="flex flex-col gap-3" data-duty-tab="store">
      <h2 className="text-base font-semibold">{t('store.title')}</h2>
      {storeCode !== null && (
        <>
          <WaitingRows storeCode={storeCode} />
          <ProposeButton storeCode={storeCode} draft={draft} />
          <PreviewToggle storeCode={storeCode} />
        </>
      )}
    </section>
  )
}
