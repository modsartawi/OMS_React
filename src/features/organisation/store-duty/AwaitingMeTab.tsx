import { useTranslation } from 'react-i18next'
import type { DutyTabProps } from './tab-props'

/** The Awaiting me tab — F's stub; oms 1004 replaces the body (before/after lines, Approve, Reject). */
export default function AwaitingMeTab(_props: DutyTabProps) {
  const { t } = useTranslation('store-duty')
  return (
    <section className="flex flex-col gap-3" data-duty-tab="awaiting">
      <h2 className="text-base font-semibold">{t('awaiting.title')}</h2>
    </section>
  )
}
