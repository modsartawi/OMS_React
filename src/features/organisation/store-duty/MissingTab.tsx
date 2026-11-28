import { useTranslation } from 'react-i18next'
import type { DutyTabProps } from './tab-props'

/** The Missing tab — F's stub; oms 1004 replaces the body (missing period hours, Confirm unchanged). */
export default function MissingTab(_props: DutyTabProps) {
  const { t } = useTranslation('store-duty')
  return (
    <section className="flex flex-col gap-3" data-duty-tab="missing">
      <h2 className="text-base font-semibold">{t('missing.title')}</h2>
    </section>
  )
}
