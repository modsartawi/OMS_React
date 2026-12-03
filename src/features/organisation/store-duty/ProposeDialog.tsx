import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import Button from '@/core/ui/Button'
import Chip from '@/core/ui/Chip'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import Modal from '@/core/ui/Modal'
import Select from '@/core/ui/Select'
import Textarea from '@/core/ui/Textarea'
import { formatRange, fsi } from '@/core/util/bidi'
import { formatDay } from '@/core/util/date-format'
import { addDays, localToday } from '@/core/util/date-window'
import { localizedName } from '@/core/util/localized-name'
import { patchButtons, reachableStores, tickNone, tickPatch, toggleStore } from './also-for-stores'
import { comingPeriodsQuery, STORE_DUTY_KEY } from './api'
import { useDutyStore, type DutyDraftWeek } from './duty-store'
import { Pill, useRefusalText } from './ProposalBits'
import {
  overlapsWaiting,
  proposeBody,
  proposeProblems,
  REASON_CODES,
  startsInPast,
  type ProposeForm,
} from './propose-form'
import { DUTY_PROPOSALS_KEY, myPatchesQuery, routeQuery, storeDutyProposalsApi, waitingQuery } from './proposals-api'
import { DUTY_KINDS, type DutyProposeResult } from './wire'

/**
 * The propose dialog (oms 1004): kind (normal from a date / temporary from–to with a reason / period inside a coming
 * period), dates, reason, note, "Also for other stores" with a whole-patch tick, who it will go to
 * (`Proposals/Route`, nothing sent), and the past-start and overlap warnings. Sends `POST StoreDutyWeb/Proposals`; each
 * ticked store gets its own proposal. The week and staffing come from 1003's editor (`draft`); a preset from "Open the
 * draft" (`duty-store.proposePreset`) fills the kind, period and dates.
 */
export default function ProposeDialog({ storeCode, draft, onClose }: { storeCode: string; draft: DutyDraftWeek; onClose: () => void }) {
  const { t, i18n } = useTranslation('store-duty')
  const client = useQueryClient()
  const refusalText = useRefusalText()
  const preset = useDutyStore((s) => s.proposePreset)
  const clearDraft = useDutyStore((s) => s.clearDraft)
  const today = localToday()

  const [form, setForm] = useState<ProposeForm>(() => ({
    kind: preset?.kind ?? 'NORMAL',
    from: preset?.from?.slice(0, 10) ?? addDays(today, 1),
    to: preset?.to?.slice(0, 10) ?? '',
    reasonCode: '',
    note: '',
    periodId: preset?.periodId ?? '',
  }))
  const [ticked, setTicked] = useState<Set<string>>(tickNone)
  const patch = (change: Partial<ProposeForm>) => setForm((f) => ({ ...f, ...change }))

  const patches = useQuery(myPatchesQuery())
  const periods = useQuery(comingPeriodsQuery(storeCode))
  const waiting = useQuery(waitingQuery(storeCode))
  const setPeriods = (periods.data ?? []).filter((p) => p.fromDate !== null && p.toDate !== null)
  const period = setPeriods.find((p) => p.periodId === form.periodId) ?? null
  const periodDates = period ? { fromDate: period.fromDate!, toDate: period.toDate! } : null

  const problems = proposeProblems(form, periodDates)
  const also = [...ticked].sort()
  // The note is left out, so typing it does not ask again (the query key is hashed by value).
  const routeBody = problems.length === 0 ? proposeBody({ ...form, note: '' }, storeCode, draft, also) : null
  const route = useQuery(routeQuery(routeBody))

  const send = useMutation({
    mutationFn: () => storeDutyProposalsApi.propose(proposeBody(form, storeCode, draft, also)),
    onSuccess: (result: DutyProposeResult) => {
      const atOnce = result.proposals.length > 0 && result.proposals.every((p) => p.rosterId !== '')
      toast.success(atOnce ? t('propose.sentAtOnce') : t('propose.sent'))
      for (const w of result.warnings) toast.warning(localizedName({ nameEn: w.messageEn, nameAr: w.messageAr }, i18n.language))
      clearDraft()
      void client.invalidateQueries({ queryKey: DUTY_PROPOSALS_KEY })
      // A proposal that applies at once changes the rosters, week and resulting hours.
      void client.invalidateQueries({ queryKey: STORE_DUTY_KEY })
      onClose()
    },
  })

  const pastStart = startsInPast(form.from, today)
  const overlap = overlapsWaiting(form, waiting.data ?? [])
  const buttons = patchButtons(patches.data ?? [], storeCode)
  const reach = reachableStores(patches.data ?? [], storeCode)

  return (
    <Modal
      open
      title={t('propose.title')}
      width="40rem"
      onClose={() => !send.isPending && onClose()}
      dismissable={!send.isPending}
      footer={
        <>
          <Button variant="outlined" onClick={onClose} disabled={send.isPending}>
            {t('propose.cancel')}
          </Button>
          <Button variant="primary" disabled={problems.length > 0 || send.isPending} onClick={() => send.mutate()} data-propose-send="">
            {t('propose.send')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3 text-xs" data-propose-dialog={storeCode}>
        <div role="group" aria-label={t('propose.kindLabel')} className="grid grid-cols-3 gap-2">
          {DUTY_KINDS.map((kind) => (
            <Chip
              key={kind}
              on={form.kind === kind}
              className="h-auto flex-col items-start py-1.5"
              onClick={() => patch({ kind })}
              data-propose-kind={kind}
            >
              <span className="font-medium">{t(`propose.kind.${kind}`)}</span>
              <span className="text-[11px] text-muted-foreground">{t(`propose.kindHint.${kind}`)}</span>
            </Chip>
          ))}
        </div>

        {form.kind === 'PERIOD' && (
          <Field label={t('propose.period')} hint={t('propose.periodHint')}>
            <Select
              value={form.periodId}
              onChange={(e) => {
                const p = setPeriods.find((x) => x.periodId === e.target.value)
                patch({ periodId: e.target.value, from: p?.fromDate?.slice(0, 10) ?? form.from, to: p?.toDate?.slice(0, 10) ?? form.to })
              }}
              data-propose-period=""
            >
              <option value="">{t('propose.periodPick')}</option>
              {setPeriods.map((p) => (
                <option key={p.periodId} value={p.periodId}>
                  {`${fsi(localizedName(p, i18n.language))} ${fsi(formatRange(formatDay(p.fromDate), formatDay(p.toDate)))}`}
                </option>
              ))}
            </Select>
          </Field>
        )}

        <div className="grid grid-cols-2 gap-3">
          <Field label={t('propose.from')}>
            <Input type="date" value={form.from} onChange={(e) => patch({ from: e.target.value })} dir="ltr" data-propose-from="" />
          </Field>
          {form.kind !== 'NORMAL' && (
            <Field label={t('propose.to')}>
              <Input type="date" value={form.to} onChange={(e) => patch({ to: e.target.value })} dir="ltr" data-propose-to="" />
            </Field>
          )}
        </div>
        {form.kind === 'NORMAL' && <p className="text-muted-foreground">{t('propose.normalNote')}</p>}

        {form.kind === 'TEMPORARY' && (
          <Field label={t('propose.reason')}>
            <Select value={form.reasonCode} onChange={(e) => patch({ reasonCode: e.target.value })} data-propose-reason="">
              <option value="">{t('propose.reasonPick')}</option>
              {REASON_CODES.map((r) => (
                <option key={r} value={r}>
                  {t(`propose.reasons.${r}`)}
                </option>
              ))}
            </Select>
          </Field>
        )}

        <Field label={t('propose.note')}>
          <Textarea rows={2} value={form.note} onChange={(e) => patch({ note: e.target.value })} data-propose-note="" />
        </Field>

        <fieldset className="flex flex-col gap-2 rounded-lg border border-border p-2">
          <legend className="px-1 font-medium">{t('propose.also.title')}</legend>
          {reach.length === 0 ? (
            <p className="text-muted-foreground">{t('propose.also.empty')}</p>
          ) : (
            <>
              <div className="flex flex-wrap gap-1.5">
                {buttons.map((b) => (
                  <Button
                    key={b.patch.positionId}
                    variant="outlined"
                    onClick={() => setTicked((s) => tickPatch(s, b.patch, storeCode))}
                    data-tick-patch={b.patch.positionId}
                  >
                    {t('propose.also.patch', { name: fsi(b.patch.nameEn), count: fsi(b.count) })}
                  </Button>
                ))}
                <Button variant="text" onClick={() => setTicked(tickNone())} data-tick-none="">
                  {t('propose.also.none')}
                </Button>
              </div>
              <div className="grid max-h-32 grid-cols-4 gap-1 overflow-auto">
                {reach.map((code) => (
                  <label key={code} className="inline-flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={ticked.has(code)}
                      onChange={() => setTicked((s) => toggleStore(s, code))}
                      aria-label={t('propose.also.store', { store: fsi(code) })}
                      data-also-store={code}
                    />
                    <Ltr>{code}</Ltr>
                  </label>
                ))}
              </div>
              <p className="text-muted-foreground">{t('propose.also.caption')}</p>
            </>
          )}
        </fieldset>

        <RouteLine loading={route.isFetching} failed={route.isError} steps={route.data} count={1 + also.length} />

        {pastStart && <Pill tone="attention">{t('propose.warn.pastStart')}</Pill>}
        {overlap && <Pill tone="attention">{t('propose.warn.overlaps')}</Pill>}
        {problems.length > 0 && (
          <ul className="text-danger-800" data-propose-problems="">
            {problems.map((p) => (
              <li key={p}>{t(`propose.problem.${p}`)}</li>
            ))}
          </ul>
        )}
        {send.isError && <ErrorBanner message={refusalText(send.error)} className="p-2" />}
      </div>
    </Modal>
  )
}

function RouteLine({
  loading,
  failed,
  steps,
  count,
}: {
  loading: boolean
  failed: boolean
  steps: { storeCode: string; steps: { personNameEn: string; personNameAr: string; levelNameEn: string; levelNameAr: string }[] }[] | undefined
  count: number
}) {
  const { t, i18n } = useTranslation('store-duty')
  if (loading) return <p className="text-muted-foreground">{t('propose.route.loading')}</p>
  if (failed) return <p className="text-muted-foreground">{t('propose.route.failed')}</p>
  if (!steps) return null
  const first = steps[0]?.steps[0]
  return (
    <p data-propose-route="">
      {t('propose.route.count', { count: fsi(count) })} <span className="font-medium">{t('propose.route.label')}</span>{' '}
      {first ? (
        <bdi className="font-medium">
          {t('propose.route.step', {
            name: fsi(localizedName({ nameEn: first.personNameEn, nameAr: first.personNameAr }, i18n.language)),
            level: fsi(localizedName({ nameEn: first.levelNameEn, nameAr: first.levelNameAr }, i18n.language)),
          })}
        </bdi>
      ) : (
        t('propose.route.atOnce')
      )}{' '}
      {t('propose.route.unchanged')}
    </p>
  )
}
