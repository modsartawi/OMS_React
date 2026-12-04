import { useTranslation } from 'react-i18next'
import { fsi } from '@/core/util/bidi'
import { priorityTiers } from './priority'

/**
 * The priority line (oms 1036, BackOffice 4739): the order in which a short warehouse serves the order types, each named in
 * the reader's language. Nothing for a release at parity (no `priority`).
 */
export default function PriorityLine({ priority, className = '' }: { priority: string | undefined; className?: string }) {
  const { t } = useTranslation('demand-planning-other-orders')
  const tiers = priorityTiers(priority)
  if (tiers.length === 0) return null
  const order = tiers.map((tier) => fsi(t(`priority.tier.${tier}`))).join(t('priority.then'))
  return (
    <p className={`text-xs text-muted-foreground ${className}`} data-dp-priority={tiers.join(',')}>
      {t('priority.line', { order })}
    </p>
  )
}
