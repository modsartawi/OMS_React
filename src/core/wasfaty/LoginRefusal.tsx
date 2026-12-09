import { useTranslation } from 'react-i18next'
import { apiErrorMessage } from '@/core/api'
import ErrorBanner from '@/core/ui/ErrorBanner'
import { loginRefusalCode } from './login'

/**
 * A Wasfaty login door's refusal, inline (oms 1068): an unknown store, not an employee, an empty clinician id, missing
 * fields. A known `WFL-0000n` is worded by the page (`ns`, keys `refusal.<code>`); anything else shows the server's own
 * words. `data-refusal` names the code (or `other`) for tests and drives. `titleKey` (review O5): a failed READ says so
 * (`refusal.readTitle`), a failed save keeps `refusal.title`.
 */
export default function LoginRefusal({ error, ns, titleKey = 'refusal.title' }: { error: unknown; ns: string; titleKey?: string }) {
  const { t } = useTranslation(ns)
  const code = loginRefusalCode(error)
  const message = code !== null ? t(`refusal.${code}`) : apiErrorMessage(error, t('refusal.fallback'))
  return (
    <div data-refusal={code ?? 'other'}>
      <ErrorBanner title={t(titleKey)} message={message} className="p-3" />
    </div>
  )
}
