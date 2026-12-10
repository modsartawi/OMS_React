import { useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Eye, Loader2, MapPin } from 'lucide-react'
import { apiErrorCode, apiErrorMessage } from '@/core/api'
import { WP_ORDER_REVEAL_ERRORS, wpCalendarDay, wpPatientMapUrl, type WpPatientDetails } from '@/core/models/wasfaty-plus-orders'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Ltr from '@/core/ui/Ltr'
import { formatPair, formatParts } from '@/core/util/bidi'
import { formatDateTime } from '@/core/util/date-format'
import { wpPatientReveal } from './api'
import { Fact, Facts } from './WpFacts'

const NS = 'wasfaty-plus-orders'

/**
 * **Show patient details** (oms 1073; BackOffice 5052 `POST WasfatyWeb/WpOrders/Reveal`, story 25): one click asks the
 * door, which logs the reveal (who, when, which order) before it answers the full national id, date of birth, blood
 * group, address and location. The button says so.
 *
 * 🚩 Not kept (spec 5048 D5): the answer lives in this component's mutation only (`gcTime: 0`, no query key). The order's
 * view is keyed by its order id, so closing or switching the order unmounts this and the details go with it; opening
 * the order again shows the button again, and a second reveal is a second log row.
 */
export default function WpPatientReveal({ orderId }: { orderId: string }) {
  const { t } = useTranslation(NS)
  const reveal = useMutation(wpPatientReveal(orderId))

  if (reveal.status === 'success') return <RevealedPatient details={reveal.data} />

  return (
    <div className="mt-3 space-y-2" data-reveal-state={reveal.status}>
      <Button variant="outlined" onClick={() => reveal.mutate()} disabled={reveal.isPending} data-reveal-patient="">
        {reveal.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <Eye className="h-3.5 w-3.5" aria-hidden />}
        {t('reveal.show')}
      </Button>
      <p className="text-xs text-muted-foreground">{t('reveal.logged')}</p>
      {reveal.status === 'error' && (
        <ErrorBanner
          title={t('reveal.failedTitle')}
          message={
            apiErrorCode(reveal.error) === WP_ORDER_REVEAL_ERRORS.notLogged
              ? t('reveal.notLogged')
              : apiErrorMessage(reveal.error, t('reveal.failedFallback'))
          }
          className="p-3"
        />
      )}
    </div>
  )
}

/** The patient in full, as the reveal answered: machine values isolated LTR, the address in its own direction. */
export function RevealedPatient({ details }: { details: WpPatientDetails }) {
  const { t } = useTranslation(NS)
  const map = wpPatientMapUrl(details.latitude, details.longitude)
  const dateOfBirth = wpCalendarDay(details.dateOfBirth)
  const address = formatParts([details.addressLine1, details.addressLine2, details.area, details.city])
  return (
    <div className="mt-3 rounded-md border border-border/60 p-3" data-revealed-patient="">
      <Facts title={t('reveal.title')}>
        <Fact label={t('patient.nationalId')} value={details.nationalId} data={{ 'data-revealed-national-id': '' }} />
        <Fact label={t('reveal.dateOfBirth')} value={dateOfBirth} />
        <Fact label={t('reveal.bloodGroup')} value={details.bloodGroup} />
        <Fact label={t('reveal.address')} free={address} />
        {map && (
          <Fact label={t('reveal.location')}>
            <span className="flex flex-wrap items-center gap-x-2">
              <Ltr>{formatPair(details.latitude, details.longitude)}</Ltr>
              <a href={map} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 text-primary underline">
                <MapPin className="h-3 w-3" aria-hidden />
                {t('reveal.map')}
              </a>
            </span>
          </Fact>
        )}
      </Facts>
      {details.revealedAt && (
        <p className="mt-2 text-xs text-muted-foreground">
          {t('reveal.revealedAt')} <Ltr>{formatDateTime(details.revealedAt)}</Ltr>
        </p>
      )}
    </div>
  )
}
