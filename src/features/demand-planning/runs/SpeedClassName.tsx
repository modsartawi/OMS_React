import { useTranslation } from 'react-i18next'
import Ltr from '@/core/ui/Ltr'

/**
 * A speed class (BackOffice spec 4791 ticket 4794) by its label, its code beside it: the codes are the ticket's
 * (fast/medium/slow/rare/none/new), the labels the spec's (daily/weekly/monthly/rarer/none/new) — decision O26. Never called a
 * grade or a health class: those are other things.
 */
export default function SpeedClassName({ code }: { code: string }) {
  const { t } = useTranslation('demand-planning-runs')
  return (
    <span data-dp-speed-class={code}>
      {t(`speedClass.label.${code}`, { defaultValue: code })}{' '}
      <span className="text-xs text-muted-foreground">
        (<Ltr>{code}</Ltr>)
      </span>
    </span>
  )
}
