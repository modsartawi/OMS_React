import { useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router'
import { Loader2, Save } from 'lucide-react'
import { apiErrorCode, apiErrorMessage } from '@/core/api'
import { ST_AMOUNT_COLUMNS, ST_CORRECTION_NOTE_MAX, ST_MONTH_REFUSALS, type StValues } from '@/core/models/store-target-months'
import { amountText, correctionBlock, correctionBody, emptyCorrection, refusalProblems, type CorrectionForm as Form } from '@/core/store-targets/month'
import { reasonName } from '@/core/store-targets/requests'
import { stRequestHref } from '@/core/store-targets/routes'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import Select from '@/core/ui/Select'
import Textarea from '@/core/ui/Textarea'
import { notify } from '@/core/services/notify'
import { fsi } from '@/core/util/bidi'
import { SM_KEY, SM_KEYS, smApi } from './api'
import { CorrectionCard } from './CorrectionCard'
import { Failed, ProblemList, Spinner, useFigureName, useSm } from './parts'

/**
 * Correct a published store's month (BackOffice 4977): new figures (only those this database's target table keeps), the
 * reason (never saved without one) and a note; optionally answering a change request (`?request=`, web 1064's "Answer with a
 * correction"). The publish's checks run on the corrected row: their warnings come back named and are accepted with the note.
 */
export function CorrectionForm({ month, store, current, currency, requestId }: { month: string; store: string; current: StValues; currency: string; requestId: string }) {
  const { t, lang } = useSm()
  const figureName = useFigureName()
  const queryClient = useQueryClient()
  const sending = useRef(false)
  const [, setParams] = useSearchParams()
  const [form, setForm] = useState<Form>(() => emptyCorrection(store, requestId))
  const reasons = useQuery({ queryKey: SM_KEYS.reasons, queryFn: smApi.reasons, retry: false, staleTime: 60_000 })
  const columns = useQuery({ queryKey: SM_KEYS.columns, queryFn: smApi.columns, retry: false, staleTime: 60_000 })
  const correct = useMutation({
    mutationFn: () => smApi.correct(month, correctionBody(form, current)),
    onSettled: () => {
      sending.current = false
    },
    onSuccess: (done) => {
      notify.success(t('correct.done', { store: fsi(done.storeCode) }))
      setForm(emptyCorrection(store))
      // The request is answered: a reload or a later correction must not send it again.
      if (form.requestId)
        setParams(
          (p) => {
            const q = new URLSearchParams(p)
            q.delete('request')
            return q
          },
          { replace: true },
        )
      void queryClient.invalidateQueries({ queryKey: [...SM_KEY, 'month', month] })
    },
  })
  if (reasons.isError) return <Failed error={reasons.error} />
  if (columns.isError) return <Failed error={columns.error} />
  if (!reasons.data || !columns.data) return <Spinner />
  const kept = new Set(columns.data.headings.filter((h) => h.inTable).map((h) => h.name))
  const figures = ST_AMOUNT_COLUMNS.filter((c) => kept.has(c))
  const block = correctionBlock(form, current)
  const warned = apiErrorCode(correct.error) === ST_MONTH_REFUSALS.correctionUnaccepted
  const set = (next: Partial<Form>) => {
    correct.reset()
    setForm((f) => ({ ...f, ...next }))
  }
  const now = (c: string) => (typeof current[c] === 'number' ? (current[c] as number) : null)
  return (
    <section className="flex min-w-0 flex-col gap-2 rounded-lg border border-attention-border p-3" data-sm-correct-form={store}>
      <h2 className="text-sm font-semibold">{t('correct.title', { store: fsi(store), month: fsi(month) })}</h2>
      {form.requestId && (
        <p className="text-sm" data-sm-answers-request={form.requestId}>
          {t('correct.answers')}{' '}
          <Link to={stRequestHref(form.requestId, lang)} className="font-mono text-primary hover:underline">
            <Ltr>{form.requestId}</Ltr>
          </Link>
        </p>
      )}
      <p className="text-xs text-muted-foreground">{t('correct.hint')}</p>
      <div className="grid min-w-0 grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-2" data-sm-figures={figures.length}>
        {figures.map((c) => (
          <Field key={c} label={figureName(c)} hint={t('correct.now', { value: fsi(amountText(now(c), currency)) })} className="min-w-0">
            <Input
              value={form.figures[c] ?? ''}
              onChange={(e) => set({ figures: { ...form.figures, [c]: e.target.value } })}
              inputMode="decimal"
              dir="ltr"
              className="w-full font-mono"
              data-sm-figure-input={c}
            />
          </Field>
        ))}
      </div>
      <Field label={t('correct.reason')} className="min-w-0">
        <Select value={form.reason} onChange={(e) => set({ reason: e.target.value })} className="max-w-full" data-sm-reason="">
          <option value="">{t('correct.pickReason')}</option>
          {reasons.data
            .filter((r) => r.active)
            .map((r) => (
              <option key={r.code} value={r.code}>
                {fsi(reasonName(r, lang))}
              </option>
            ))}
        </Select>
      </Field>
      <Field label={t('correct.note')} className="min-w-0">
        <Textarea value={form.note} onChange={(e) => set({ note: e.target.value })} rows={2} maxLength={ST_CORRECTION_NOTE_MAX} dir="auto" className="w-full" data-sm-note="" />
      </Field>
      {correct.isError && (
        <div className="flex min-w-0 flex-col gap-1.5" data-sm-correct-refused={apiErrorCode(correct.error) ?? ''}>
          <ErrorBanner className="p-2.5" title={t(warned ? 'correct.warnedTitle' : 'correct.refusedTitle')} message={apiErrorMessage(correct.error, t('failed'))} />
          <ProblemList problems={refusalProblems(correct.error)} rowWord={false} />
        </div>
      )}
      {(warned || form.acceptWarnings) && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.acceptWarnings} onChange={(e) => setForm((f) => ({ ...f, acceptWarnings: e.target.checked }))} data-sm-accept-warnings="" />
          {t('correct.acceptWarnings')}
        </label>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {block && (
          <span className="text-xs text-muted-foreground" data-sm-block={block}>
            {t(`correct.block.${block}`)}
          </span>
        )}
        <Button
          onClick={() => {
            if (block !== null || sending.current) return
            sending.current = true
            correct.mutate()
          }}
          disabled={block !== null || correct.isPending}
          data-sm-correct-send=""
        >
          {correct.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <Save className="h-3.5 w-3.5" aria-hidden />}
          {t('correct.send')}
        </Button>
      </div>
      {correct.data && (
        <ul className="flex min-w-0 flex-col" data-sm-correct-done="">
          <CorrectionCard c={correct.data} currency={currency} showStore={false} />
        </ul>
      )}
    </section>
  )
}
