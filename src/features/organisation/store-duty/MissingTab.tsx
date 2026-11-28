import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { apiErrorCode, apiErrorMessage } from '@/core/api'
import { boardQuery } from '@/core/organisation/board-query'
import { PATCH_LEVEL } from '@/core/organisation/board'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Ltr from '@/core/ui/Ltr'
import Select from '@/core/ui/Select'
import { TD, TH } from '@/core/ui/sheet-table'
import { formatRange, fsi } from '@/core/util/bidi'
import { formatDay } from '@/core/util/date-format'
import { localizedName } from '@/core/util/localized-name'
import ConfirmUnchangedDialog from './ConfirmUnchangedDialog'
import { draftFromPart } from './draft-week'
import { useDutyStore } from './duty-store'
import { canTick, missingCounts, sortMissing } from './missing'
import { Pill } from './ProposalBits'
import { missingPeriodsQuery, missingQuery } from './proposals-api'
import type { DutyTabProps } from './tab-props'
import type { DutyMissingStore, DutyYearPeriod } from './wire'

/**
 * Missing period hours (oms 1004): for a must-confirm period with its dates set, the stores in the user's reach with no
 * approved period roster yet — waiting, or nothing proposed (`GET StoreDutyWeb/Periods/Missing`, scoped by the server:
 * head office all, a holder or acting person their stores, a deputy none, a login with no seat `DutyMissingNoSeat`).
 * Tick nothing-proposed rows to "Confirm last year's hours unchanged"; "Open the draft" hands the draft's first part to
 * the Store tab's editor, presets the propose dialog to the period and jumps the calendar to it.
 */
export default function MissingTab({ navigate }: DutyTabProps) {
  const { t, i18n } = useTranslation('store-duty')
  const periods = useQuery(missingPeriodsQuery())
  const [picked, setPicked] = useState<string | null>(null)
  const periodId = picked ?? periods.data?.[0]?.periodId ?? null
  const period = periods.data?.find((p) => p.periodId === periodId) ?? null
  const missing = useQuery(missingQuery(periodId))
  const board = useQuery(boardQuery())
  const [ticked, setTicked] = useState<Set<string>>(new Set())
  const [confirming, setConfirming] = useState(false)

  const patchOf = new Map<string, string>()
  for (const pos of board.data?.positions ?? [])
    if (pos.levelCode === PATCH_LEVEL) for (const s of pos.stores) patchOf.set(s.storeCode, localizedName(pos, i18n.language))

  // No seat, or an empty answer (a deputy only): the list is for the supervisor and the managers above (wire-duty §0).
  const notForYou = (missing.isError && apiErrorCode(missing.error) === 'DutyMissingNoSeat') || (missing.isSuccess && missing.data.length === 0)
  const rows = missing.data ? sortMissing(missing.data) : []
  const counts = missingCounts(rows)
  const tickedRows = rows.filter((r) => ticked.has(r.storeCode) && canTick(r))

  return (
    <section className="flex flex-col gap-3" data-duty-tab="missing">
      <h2 className="text-base font-semibold">{t('missing.title')}</h2>
      {periods.data && periods.data.length === 0 && <p className="text-sm text-muted-foreground">{t('missing.periodNone')}</p>}
      {periods.data && periods.data.length > 0 && (
        <div className="flex flex-wrap items-end gap-3">
          <Field label={t('missing.period')} className="w-72">
            <Select
              value={periodId ?? ''}
              onChange={(e) => {
                setPicked(e.target.value)
                setTicked(new Set())
              }}
              data-missing-period=""
            >
              {periods.data.map((p) => (
                <option key={p.periodId} value={p.periodId}>
                  {`${fsi(localizedName(p, i18n.language))} ${fsi(formatRange(formatDay(p.fromDate), formatDay(p.toDate)))}`}
                </option>
              ))}
            </Select>
          </Field>
          {missing.data && (
            <>
              <Pill tone="post">{t('missing.countWaiting', { count: fsi(counts.waiting) })}</Pill>
              <Pill tone="attention">{t('missing.countNothing', { count: fsi(counts.nothing) })}</Pill>
            </>
          )}
          <Button variant="primary" className="ms-auto" disabled={tickedRows.length === 0} onClick={() => setConfirming(true)} data-missing-confirm="">
            {t('missing.confirm')}
          </Button>
        </div>
      )}
      {notForYou && (
        <p className="text-sm text-muted-foreground" data-missing-not-for-you="">
          {t('missing.notForYou')}
        </p>
      )}
      {missing.isError && !notForYou && <ErrorBanner message={apiErrorMessage(missing.error, t('missing.loadFailed'))} className="p-2" />}
      {rows.length > 0 && period && (
        <div className="overflow-auto rounded-lg border border-border">
          <table className="w-full text-xs">
            <thead className="bg-muted">
              <tr>
                <th className={TH}>
                  <span className="sr-only">{t('missing.col.tick')}</span>
                </th>
                <th className={TH}>{t('missing.col.store')}</th>
                <th className={TH}>{t('missing.col.patch')}</th>
                <th className={TH}>{t('missing.col.state')}</th>
                <th className={TH}>{t('missing.col.lastYear')}</th>
                <th className={TH}>{t('missing.col.actions')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <MissingRow
                  key={r.storeCode}
                  row={r}
                  period={period}
                  patch={patchOf.get(r.storeCode) ?? ''}
                  ticked={ticked.has(r.storeCode)}
                  onTick={() =>
                    setTicked((s) => {
                      const next = new Set(s)
                      if (next.has(r.storeCode)) next.delete(r.storeCode)
                      else next.add(r.storeCode)
                      return next
                    })
                  }
                  navigate={navigate}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-muted-foreground">{t('missing.footer')}</p>
      {confirming && periodId && (
        <ConfirmUnchangedDialog
          periodId={periodId}
          rows={tickedRows}
          onClose={() => {
            setConfirming(false)
            setTicked(new Set())
          }}
        />
      )}
    </section>
  )
}

function MissingRow({
  row,
  period,
  patch,
  ticked,
  onTick,
  navigate,
}: {
  row: DutyMissingStore
  period: DutyYearPeriod
  patch: string
  ticked: boolean
  onTick: () => void
  navigate: DutyTabProps['navigate']
}) {
  const { t } = useTranslation('store-duty')
  const openDraft = useDutyStore((s) => s.openDraft)
  const first = row.draft?.parts[0]
  return (
    <tr className="border-t border-border" data-missing-row={row.storeCode}>
      <td className={TD}>
        {canTick(row) && (
          <input type="checkbox" checked={ticked} onChange={onTick} aria-label={t('missing.tickRow', { store: fsi(row.storeCode) })} data-missing-tick={row.storeCode} />
        )}
      </td>
      <td className={TD}>
        <span className="font-mono font-semibold"><Ltr>{row.storeCode}</Ltr></span>
      </td>
      <td className={TD}>
        <bdi>{patch}</bdi>
      </td>
      <td className={TD}>{t(`missing.state.${row.status}`)}</td>
      <td className={`${TD} whitespace-normal`}>
        {!row.draft || row.draft.empty || row.draft.parts.length === 0 ? (
          <span className="text-muted-foreground">{t('missing.emptyDraft')}</span>
        ) : (
          <ul>
            {row.draft.parts.map((p) => (
              <li key={p.partNo}>
                {t('missing.part', { dates: fsi(formatRange(formatDay(p.fromDate), formatDay(p.toDate))), hours: fsi(p.weeklyOpenHours) })}
              </li>
            ))}
          </ul>
        )}
      </td>
      <td className={TD}>
        {first ? (
          <Button
            variant="text"
            onClick={() => {
              openDraft({
                storeCode: row.storeCode,
                draft: draftFromPart(first),
                proposePreset: { kind: 'PERIOD', periodId: period.periodId, from: first.fromDate.slice(0, 10), to: first.toDate.slice(0, 10) },
                calendarFrom: (period.fromDate ?? first.fromDate).slice(0, 10),
              })
              navigate({ tab: 'store', store: row.storeCode })
            }}
            data-open-draft={row.storeCode}
          >
            {t('missing.openDraft')}
          </Button>
        ) : (
          <Button variant="text" onClick={() => navigate({ tab: 'store', store: row.storeCode })} data-open-store={row.storeCode}>
            {t('missing.openStore')}
          </Button>
        )}
      </td>
    </tr>
  )
}
