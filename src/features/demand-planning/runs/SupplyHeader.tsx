import { useEffect } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Select from '@/core/ui/Select'
import StatusBadge from '@/core/ui/StatusBadge'
import { fsi } from '@/core/util/bidi'
import { statusSeverity } from './runs'
import { dayOf, rememberWarehouse, supplyWarehouse, withWarehouse } from './supply'

const NS = 'demand-planning-runs'

const storage = (): Storage | { getItem(): null; setItem(): void } =>
  typeof sessionStorage === 'undefined' ? { getItem: () => null, setItem: () => {} } : sessionStorage

/**
 * The warehouse a supply page opens on and the setter that keeps it for the other page (oms 1022): the address's
 * `?warehouse=`, else the one picked on another supply page this session, else '' (the server's first). A pick is written
 * to the address (and kept for the other pages), so a reload, Back, or a shared link keeps it. The address is updated
 * from its own latest value, never a copy taken earlier, so nothing older is written back over it.
 */
export function useSupplyWarehouse(): [string, (warehouse: string) => void] {
  const [params, setParams] = useSearchParams()
  const warehouse = supplyWarehouse(storage(), `?${params.toString()}`)
  // One opened from a link is the session's too, so the other supply pages (opened from the menu) open on it.
  useEffect(() => {
    if (warehouse) rememberWarehouse(storage(), warehouse)
  }, [warehouse])
  return [
    warehouse,
    (next: string) => {
      rememberWarehouse(storage(), next)
      setParams((prev) => withWarehouse(prev, next))
    },
  ]
}

/**
 * The supply pages' header (oms 1022): the warehouse picker, when the figures were written and how the newest job went,
 * its error (the figures are then the last good ones), and the door to the other page on the same warehouse.
 */
export default function SupplyHeader({
  warehouse,
  warehouses,
  onWarehouse,
  stampText,
  builtTime,
  status,
  error,
  other,
}: {
  warehouse: string
  warehouses: readonly string[]
  onWarehouse: (warehouse: string) => void
  /** What the figures are of ("Measured in the week of …"), already said; '' = none yet. */
  stampText: string
  builtTime: string
  status: string
  error: string
  other: { to: string; labelKey: string }
}) {
  const { t } = useTranslation(NS)
  const options = warehouse && !warehouses.includes(warehouse) ? [warehouse, ...warehouses] : warehouses
  const time = /T(\d{2}:\d{2})/.exec(builtTime)?.[1] ?? ''
  // one machine value (date and time), isolated once
  const when = dayOf(builtTime) && time ? `${dayOf(builtTime)} ${time}` : ''
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-end gap-3">
        <Field label={t('supply.warehouse')}>
          <Select value={warehouse} onChange={(e) => onWarehouse(e.target.value)} data-dp-supply-warehouse="">
            {options.length === 0 && <option value="">{t('supply.noWarehouse')}</option>}
            {options.map((w) => (
              <option key={w} value={w}>
                {fsi(w)}
              </option>
            ))}
          </Select>
        </Field>
        <div className="flex flex-wrap items-center gap-2 pb-1.5 text-xs text-muted-foreground" data-dp-supply-stamp="">
          {stampText && <span>{stampText}</span>}
          {stampText && when && <span>{t('supply.built', { when: fsi(when) })}</span>}
          <StatusBadge sev={status ? statusSeverity(status) : 'mute'}>
            {t(status ? `supply.status.${status}` : 'supply.status.never', { defaultValue: status })}
          </StatusBadge>
        </div>
        {warehouse && (
          <Link
            to={`${other.to}?warehouse=${encodeURIComponent(warehouse)}`}
            className="ms-auto pb-1.5 text-sm text-primary hover:underline"
            data-dp-supply-other=""
          >
            {t(other.labelKey, { warehouse: fsi(warehouse) })}
          </Link>
        )}
      </div>
      {error && (
        <div data-dp-supply-error="">
          <ErrorBanner className="p-2.5" title={t('supply.failedTitle')} message={t('supply.jobError', { error: fsi(error) })} />
        </div>
      )}
    </div>
  )
}
