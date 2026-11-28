import { useTranslation } from 'react-i18next'
import type { DutyTabProps } from './tab-props'

/** The Calendar tab — F's stub; oms 1005 replaces the body (year strip, per-country period tables, dates dialogs). */
export default function CalendarTab(_props: DutyTabProps) {
  const { t } = useTranslation('store-duty')
  return (
    <section className="flex flex-col gap-3" data-duty-tab="calendar">
      <h2 className="text-base font-semibold">{t('calendar.title')}</h2>
    </section>
  )
}
