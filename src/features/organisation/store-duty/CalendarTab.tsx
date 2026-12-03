import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { apiErrorMessage } from '@/core/api'
import Button from '@/core/ui/Button'
import Chip from '@/core/ui/Chip'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Ltr from '@/core/ui/Ltr'
import { localToday } from '@/core/util/date-window'
import AddPeriodDialog from './AddPeriodDialog'
import AddPeriodKindDialog from './AddPeriodKindDialog'
import { countriesOf, kindsOf, type DerivedKind } from './calendar'
import PeriodDatesDialog from './PeriodDatesDialog'
import PeriodTable from './PeriodTable'
import { yearQuery } from './periods-api'
import type { DutyTabProps } from './tab-props'
import YearStrip from './YearStrip'
import type { DutyPeriodKind, DutyYearPeriod } from './wire'

type Dialog = { kind: 'dates'; period: DutyYearPeriod } | { kind: 'addKind' } | { kind: 'addPeriod' } | null

/**
 * The Calendar tab (oms 1005, BackOffice spec 4456): country sub-tabs, the year strip and each country's period table,
 * with Set / Move dates, Add a period kind and Add a period for the duty administrator (disabled, not hidden, for
 * anyone else).
 *
 * Server gaps, degraded here: no door lists the countries or a country's period kinds, so both are read off
 * `Periods/Year` for the shown year and the next; a kind added in this visit is kept locally until a period of it
 * appears.
 */
export default function CalendarTab({ isAdmin }: DutyTabProps) {
  const { t } = useTranslation('store-duty')
  const today = localToday()
  const [year, setYear] = useState(Number(today.slice(0, 4)))
  const [picked, setPicked] = useState<string | null>(null)
  const [dialog, setDialog] = useState<Dialog>(null)
  const [addedKinds, setAddedKinds] = useState<DutyPeriodKind[]>([])

  const shown = useQuery(yearQuery(year))
  const next = useQuery(yearQuery(year + 1))
  const periods = shown.data ?? []
  const both = [...periods, ...(next.data ?? [])]
  const added = addedKinds.map((k) => k.countryCode.trim())
  const countries = [...new Set([...countriesOf(both), ...added])]
  const country = picked && countries.includes(picked) ? picked : (countries[0] ?? null)
  const countryPeriods = periods.filter((p) => p.countryCode.trim() === country)
  const kinds: DerivedKind[] = country ? kindsOf(both, country) : []
  for (const k of addedKinds)
    if (k.countryCode.trim() === country && !kinds.some((d) => d.kindId === k.kindId)) kinds.push({ ...k, countryCode: country })

  const adminTitle = isAdmin ? undefined : t('calendar.adminOnly')

  return (
    <section className="flex flex-col gap-4" data-duty-tab="calendar">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-base font-semibold">{t('calendar.title')}</h2>
        <div className="ms-auto flex items-center gap-1">
          <Button variant="text" onClick={() => setYear((y) => y - 1)} data-year-prev="">
            {t('calendar.prevYear')}
          </Button>
          <span className="px-2 text-sm font-semibold" data-year={year}>
            <Ltr>{year}</Ltr>
          </span>
          <Button variant="text" onClick={() => setYear((y) => y + 1)} data-year-next="">
            {t('calendar.nextYear')}
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {countries.length > 0 && (
          <div role="tablist" aria-label={t('calendar.countries')} className="flex flex-wrap gap-1">
            {countries.map((c) => (
              <Chip key={c} variant="tab" on={c === country} onClick={() => setPicked(c)} data-country={c}>
                <Ltr>{c}</Ltr>
              </Chip>
            ))}
          </div>
        )}
        <div className="ms-auto flex gap-2">
          <Button
            variant="outlined"
            disabled={!isAdmin}
            title={adminTitle}
            onClick={() => setDialog({ kind: 'addKind' })}
            data-add-kind=""
          >
            {t('calendar.addKind')}
          </Button>
          <Button
            variant="outlined"
            disabled={!isAdmin || country === null}
            title={adminTitle}
            onClick={() => setDialog({ kind: 'addPeriod' })}
            data-add-period=""
          >
            {t('calendar.addPeriod')}
          </Button>
        </div>
      </div>

      {shown.isError ? (
        <ErrorBanner title={t('calendar.loadFailed')} message={apiErrorMessage(shown.error, '')} className="px-3 py-2" />
      ) : shown.isPending ? (
        <p className="text-xs text-muted-foreground">{t('calendar.loading')}</p>
      ) : countryPeriods.length === 0 ? (
        <p className="text-xs text-muted-foreground" data-no-periods="">
          {t('calendar.noPeriods')}
        </p>
      ) : (
        <>
          <YearStrip periods={countryPeriods} year={year} />
          <PeriodTable
            periods={countryPeriods}
            today={today}
            isAdmin={isAdmin}
            onDates={(period) => setDialog({ kind: 'dates', period })}
          />
        </>
      )}
      <p className="text-xs text-muted-foreground">{t('calendar.kindsGap')}</p>

      {dialog?.kind === 'dates' && <PeriodDatesDialog period={dialog.period} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'addKind' && (
        <AddPeriodKindDialog
          country={country ?? ''}
          onAdded={(kind) => {
            setAddedKinds((ks) => [...ks, kind])
            setPicked(kind.countryCode.trim())
          }}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === 'addPeriod' && <AddPeriodDialog kinds={kinds} year={year} onClose={() => setDialog(null)} />}
    </section>
  )
}
