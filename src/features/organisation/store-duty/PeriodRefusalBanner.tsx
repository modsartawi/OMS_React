import { useTranslation } from 'react-i18next'
import ErrorBanner from '@/core/ui/ErrorBanner'
import { periodRefusal } from './period-refusals'

/** A refused calendar or chain write, in this side's words for a known code, else the server's text (oms 1005). */
export default function PeriodRefusalBanner({ error }: { error: unknown }) {
  const { t } = useTranslation('store-duty')
  const r = periodRefusal(error)
  return <ErrorBanner message={'key' in r ? t(r.key) : r.text} className="px-3 py-2" />
}
