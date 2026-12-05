import { Trans, useTranslation } from 'react-i18next'
import Ltr from '@/core/ui/Ltr'
import { saleWords } from './dead-stock'

/**
 * When something last sold, in words: "… N days ago", or "never" since the sales history starts. `base` names the two
 * sentences of the place it is said in (`<base>.days` with a `<d>` slot, `<base>.never`): a store's line, a return's
 * line, an item of the chain, a holder.
 */
export default function SaleWords({ of, base }: { of: { daysSinceLastSale: number | null; neverSold?: boolean }; base: string }) {
  const { t } = useTranslation('demand-planning-dead-stock')
  const sale = saleWords(of)
  if (sale.key === 'never') return <>{t(`${base}.never`)}</>
  return <Trans t={t} i18nKey={`${base}.days`} values={{ days: String(sale.days) }} components={{ d: <Ltr /> }} />
}
