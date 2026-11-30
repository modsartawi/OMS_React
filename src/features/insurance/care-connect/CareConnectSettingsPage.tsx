import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { ArrowLeft, Loader2, RotateCcw, Save } from 'lucide-react'
import { Link } from 'react-router'

import { apiErrorMessage } from '@/core/api'
import type { CareConnectSettings } from '@/core/models/care-connect-support'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import { TD, TH } from '@/core/ui/sheet-table'
import { formatRange, fsi } from '@/core/util/bidi'
import { sentenceIn } from '@/core/util/bilingual'
import { formatDateTime } from '@/core/util/date-format'
import { formatNumber } from '@/core/util/number-format'
import { canManageCareConnect } from './access'
import { CARE_CONNECT_KEY, careConnectApi, settingsKey } from './api'
import { CARE_CONNECT_PATH } from './paths'
import { caseLang } from './sections'
import { AGING_MAX, AGING_MIN, agingBody, agingProblem } from './settings'

/**
 * **Care Connect settings** (ticket 4569; BackOffice spec 4563, door 4568 `GET`/`PUT CareConnectSupport/Settings`): the
 * insurance manager sets N — the days an order may wait for its invoice after it lands before the list says it needs
 * attention — and reads who changed it, when. The value is checked as it is typed (a whole number from 1 to 30); a value
 * with a problem, or the one saved, is never sent.
 *
 * The Manage grant only (`canManageCareConnect`). The gate hides; the door refuses.
 */
export default function CareConnectSettingsPage() {
  const { t } = useTranslation('care-connect')
  return (
    <ScreenGate can={canManageCareConnect} ns="care-connect" keyPrefix="settings.access" title={t('settings.title')} subtitle={t('settings.subtitle')}>
      <SettingsBody />
    </ScreenGate>
  )
}

const rangeText = () => fsi(formatRange(AGING_MIN, AGING_MAX))

function SettingsBody() {
  const { t, i18n } = useTranslation('care-connect')
  const lang = caseLang(i18n.language)
  const queryClient = useQueryClient()
  const read = useQuery({ queryKey: settingsKey, queryFn: () => careConnectApi.settings(), retry: false })
  // The field as typed; null reads the saved value.
  const [draft, setDraft] = useState<string | null>(null)
  const [tried, setTried] = useState(false)

  const save = useMutation({
    mutationFn: (sent: { draft: string; saved: number }) => careConnectApi.saveAgingDays(sent.draft, sent.saved),
    onSuccess: (answer, sent) => {
      queryClient.setQueryData<CareConnectSettings>(settingsKey, answer)
      // The list's reasons and counts read the new N: every Care Connect read is read again.
      void queryClient.invalidateQueries({ queryKey: CARE_CONNECT_KEY })
      // A value typed while the save was in flight stays.
      setDraft((current) => (current === sent.draft ? null : current))
      setTried(false)
      toast.success(t('settings.saved'), { description: t('settings.savedDetail') })
    },
  })

  const data = read.data
  if (!data && read.isError) return <ErrorBanner title={t('settings.failed')} message={sentenceIn(apiErrorMessage(read.error, t('settings.failed')), lang, '/')} className="p-3" />
  if (!data)
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
        {t('settings.reading')}
      </p>
    )

  const saved = data.agingDays
  const typed = draft ?? String(saved)
  const problem = agingProblem(typed)
  const body = agingBody(typed, saved)
  const changed = problem === null ? body !== null : typed.trim() !== String(saved)
  const ready = body !== null && !save.isPending
  const held = problem !== null ? t('settings.fixFirst') : !changed ? t('settings.nothingChanged') : undefined

  const submit = (e: FormEvent) => {
    e.preventDefault()
    setTried(true)
    if (!ready) return
    save.mutate({ draft: typed, saved })
  }
  const discard = () => {
    setDraft(null)
    setTried(false)
    save.reset()
  }
  const problemText = problem === 'outOfRange' ? t('settings.problem.outOfRange', { range: rangeText() }) : problem ? t(`settings.problem.${problem}`) : undefined

  return (
    <div className="flex flex-col gap-3">
      <Link to={CARE_CONNECT_PATH} className="inline-flex items-center gap-1 self-start text-sm text-primary underline-offset-2 hover:underline">
        <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden />
        {t('case.back')}
      </Link>
      {read.isError && (
        <ErrorBanner title={t('settings.failed')} message={sentenceIn(apiErrorMessage(read.error, t('settings.failed')), lang, '/')} className="p-2">
          <Button variant="outlined" className="mt-2" onClick={() => void read.refetch()} disabled={read.isFetching}>
            <RotateCcw className="h-3.5 w-3.5" aria-hidden />
            {t('case.readAgain')}
          </Button>
        </ErrorBanner>
      )}

      <form onSubmit={submit} noValidate aria-label={t('settings.title')} className="flex flex-col gap-4 rounded-lg border border-border/60 bg-card p-3" data-testid="care-connect-settings-form">
        <Field
          label={t('settings.label')}
          hint={
            <span className="flex flex-col gap-0.5">
              <span>{t('settings.help')}</span>
              <span>{t('settings.range', { range: rangeText(), default: fsi(data.defaultAgingDays || 3) })}</span>
              {changed && <span className="font-medium">{t('settings.was', { value: fsi(formatNumber(saved)) })}</span>}
              {data.updatedBy && data.updatedAt && <span>{t('settings.lastChanged', { user: fsi(data.updatedBy), at: fsi(formatDateTime(data.updatedAt)) })}</span>}
            </span>
          }
          error={problemText && (tried || draft !== null) ? problemText : undefined}
        >
          <Input
            type="number"
            inputMode="numeric"
            min={AGING_MIN}
            max={AGING_MAX}
            step={1}
            dir="ltr"
            value={typed}
            onChange={(e) => setDraft(e.target.value)}
            className={`w-28 tabular-nums ${changed ? 'font-semibold' : ''}`}
            data-testid="care-connect-aging-days"
          />
        </Field>

        {save.isError && <ErrorBanner title={t('settings.notSaved')} message={sentenceIn(apiErrorMessage(save.error, t('settings.notSaved')), lang, '/')} className="p-2" />}

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border/60 pt-3">
          {changed && (
            <Button variant="text" onClick={discard} disabled={save.isPending}>
              <RotateCcw className="h-3.5 w-3.5" aria-hidden />
              {t('settings.discard')}
            </Button>
          )}
          <Button type="submit" aria-disabled={!ready} title={held} data-testid="care-connect-settings-save">
            {save.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <Save className="h-3.5 w-3.5" aria-hidden />}
            {t(save.isPending ? 'settings.saving' : 'settings.save')}
          </Button>
        </div>
      </form>

      <section className="flex flex-col gap-2 rounded-lg border border-border/60 bg-card p-3" aria-labelledby="care-connect-log-title" data-testid="care-connect-settings-log">
        <h2 id="care-connect-log-title" className="text-sm font-semibold">
          {t('settings.log.title')}
        </h2>
        {data.changes.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('settings.log.none')}</p>
        ) : (
          <div className="overflow-auto">
            <table className="w-full text-sm">
              <thead className="text-xs text-muted-foreground">
                <tr>
                  <th className={`${TH} text-end`}>{t('settings.log.old')}</th>
                  <th className={`${TH} text-end`}>{t('settings.log.new')}</th>
                  <th className={TH}>{t('settings.log.by')}</th>
                  <th className={TH}>{t('settings.log.at')}</th>
                </tr>
              </thead>
              <tbody>
                {data.changes.map((c, i) => (
                  <tr key={`${c.changedAt}-${i}`} className="border-t border-border/60">
                    <td className={`${TD} text-end tabular-nums`}>
                      <Ltr>{formatNumber(c.oldValue)}</Ltr>
                    </td>
                    <td className={`${TD} text-end tabular-nums`}>
                      <Ltr>{formatNumber(c.newValue)}</Ltr>
                    </td>
                    <td className={TD}>
                      <Ltr>{c.changedBy}</Ltr>
                    </td>
                    <td className={TD}>
                      <Ltr>{formatDateTime(c.changedAt)}</Ltr>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
