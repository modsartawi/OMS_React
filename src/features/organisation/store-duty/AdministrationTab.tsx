import { useTranslation } from 'react-i18next'
import type { DutyTabProps } from './tab-props'

/**
 * The Administration tab — F's stub; oms 1005 replaces the body (chain settings, stuck and week-old lists). The page
 * shell mounts it only for the duty administrator (`visibleTabs`).
 */
export default function AdministrationTab(_props: DutyTabProps) {
  const { t } = useTranslation('store-duty')
  return (
    <section className="flex flex-col gap-3" data-duty-tab="administration">
      <h2 className="text-base font-semibold">{t('admin.title')}</h2>
    </section>
  )
}
