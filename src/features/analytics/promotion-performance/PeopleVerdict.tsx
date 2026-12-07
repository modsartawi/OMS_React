import { useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { apiErrorCode, apiErrorMessage } from '@/core/api'
import type { CcLang } from '@/core/models/command-center'
import type {
  PromotionFound,
  PromotionPersonVerdict,
  PromotionReading,
  PromotionVerdictBody,
  PromotionVerdictReason,
} from '@/core/models/promotion-performance'
import { usePermissions } from '@/core/permissions'
import type { PpState } from '@/core/promotion-performance-routes'
import Button from '@/core/ui/Button'
import Chip from '@/core/ui/Chip'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Ltr from '@/core/ui/Ltr'
import Select from '@/core/ui/Select'
import StatusBadge from '@/core/ui/StatusBadge'
import type { Severity } from '@/core/ui/severity'
import Textarea from '@/core/ui/Textarea'
import { formatCount, fsi } from '@/core/util/bidi'
import { PP_KEYS, verdictApi, verdictReasonsQuery, verdictsQuery } from './api'
import { readingRequestOf } from './find'
import type { PpT } from './lang'
import { canGiveVerdict, VERDICT_CODES, VERDICT_NOTE_MAX, verdictBodyOf, verdictProblem, withGiven, type VerdictForm } from './verdicts'

const SEVERITY: Record<string, Severity> = { keep: 'ok', drop: 'bad', review: 'warn' }
const EMPTY: VerdictForm = { verdict: '', reason: '', note: '' }

/** `yyyy-MM-dd HH:mm:ss` shown to the minute. */
const when = (at: string): string => at.slice(0, 16)
const words = (en: string, ar: string, lang: CcLang): string => (lang === 'ar' ? ar || en : en || ar)

/**
 * The people's verdict (oms 1056; BackOffice spec 4922 "A verdict on a promotion", ticket 4931), under "Did it work?": the
 * latest verdict a person gave (keep, drop or review), its reason and note, who gave it and when; the earlier ones on
 * demand; and, for the verdict grant, the control to give one. The page says that a verdict is a record and changes no
 * promotion.
 *
 * Shown when the read carries a verdict (BO `PromotionReading.Verdict`), or for the grant once the reason list answers -
 * so the first verdict can be given. Neither (a viewer on a promotion nobody judged, or the server's switches off: the
 * read carries nothing and the routes are a bare 404) draws nothing.
 */
export default function PeopleVerdict({
  promotion,
  state,
  reading,
  lang,
  t,
}: {
  promotion: PromotionFound
  state: PpState
  reading: PromotionReading
  lang: CcLang
  t: PpT
}) {
  const client = useQueryClient()
  const can = canGiveVerdict(usePermissions())
  const reasons = useQuery({ ...verdictReasonsQuery(), enabled: can })
  const [earlierOpen, setEarlierOpen] = useState(false)
  const [giving, setGiving] = useState(false)
  const [form, setForm] = useState<VerdictForm>(EMPTY)
  const sending = useRef(false)
  const give = useMutation({
    mutationFn: (body: PromotionVerdictBody) => verdictApi.give(body),
    onSuccess: (given) => {
      // The new verdict replaces the one shown; the earlier one stays in the list.
      client.setQueryData<PromotionReading>(PP_KEYS.read(readingRequestOf(promotion, state.code)), (old) => (old ? { ...old, verdict: given } : old))
      client.setQueryData<PromotionPersonVerdict[]>(verdictsQuery(promotion).queryKey, (old) => (old ? withGiven(old, given) : old))
      setGiving(false)
      setForm(EMPTY)
    },
    onSettled: () => {
      sending.current = false
    },
  })
  const latest = reading.verdict ?? null
  const control = can && reasons.isSuccess
  if (!latest && !control) return null
  return (
    <section className="flex flex-col gap-3 rounded-lg border border-border/60 bg-card p-4" data-pp-people-verdict>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-base font-semibold">{t('people.title')}</h2>
        {control && !giving && (
          <Button variant="secondary" onClick={() => setGiving(true)} data-pp-verdict-give="">
            {t('people.give')}
          </Button>
        )}
      </div>
      <p className="text-xs text-muted-foreground" data-pp-verdict-record>
        {t('people.record')}
      </p>
      {latest ? <VerdictCard verdict={latest} lang={lang} t={t} /> : <p className="text-sm text-muted-foreground">{t('people.none')}</p>}
      {giving && reasons.data && (
        <VerdictFormView
          form={form}
          reasons={reasons.data}
          busy={give.isPending}
          error={give.error}
          lang={lang}
          t={t}
          onChange={(next) => {
            setForm(next)
            give.reset()
          }}
          onSave={() => {
            if (sending.current) return
            sending.current = true
            give.mutate(verdictBodyOf(promotion, state, form))
          }}
          onCancel={() => {
            setGiving(false)
            setForm(EMPTY)
            give.reset()
          }}
        />
      )}
      {latest && (
        <details onToggle={(e) => setEarlierOpen(e.currentTarget.open)} data-pp-verdict-earlier>
          <summary className="cursor-pointer text-sm text-muted-foreground">{t('people.earlier')}</summary>
          {earlierOpen && <Earlier promotion={promotion} lang={lang} t={t} />}
        </details>
      )}
    </section>
  )
}

/** The earlier verdicts, read when opened. */
function Earlier({ promotion, lang, t }: { promotion: PromotionFound; lang: CcLang; t: PpT }) {
  const list = useQuery(verdictsQuery(promotion))
  if (list.isPending)
    return (
      <p className="py-2 text-sm text-muted-foreground" role="status">
        {t('people.earlierLoading')}
      </p>
    )
  if (list.isError) return <ErrorBanner message={apiErrorMessage(list.error, t('people.earlierFailed'))} />
  return <VerdictHistory list={list.data} lang={lang} t={t} />
}

/** Every verdict of the promotion, newest first, the current one marked - exported for the component test. */
export function VerdictHistory({ list, lang, t }: { list: PromotionPersonVerdict[]; lang: CcLang; t: PpT }) {
  if (list.length === 0) return <p className="py-2 text-sm text-muted-foreground">{t('people.none')}</p>
  return (
    <ul className="flex flex-col gap-2 pt-2">
      {list.map((v) => (
        <li key={v.verdictId} className="rounded-md border border-border/40 p-2" data-pp-verdict-row={v.verdictId}>
          <VerdictCard verdict={v} lang={lang} t={t} />
        </li>
      ))}
    </ul>
  )
}

function VerdictCard({ verdict, lang, t }: { verdict: PromotionPersonVerdict; lang: CcLang; t: PpT }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 text-sm" data-pp-person-verdict={verdict.verdict}>
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge sev={SEVERITY[verdict.verdict] ?? 'mute'}>{words(verdict.verdictEn, verdict.verdictAr, lang)}</StatusBadge>
        <span className="min-w-0">
          <bdi>{words(verdict.reasonEn, verdict.reasonAr, lang)}</bdi>
        </span>
        {verdict.current && (
          <span className="text-xs text-muted-foreground" data-pp-verdict-current="">
            {t('people.current')}
          </span>
        )}
      </div>
      {verdict.note && (
        <p className="whitespace-pre-wrap break-words text-sm">
          <bdi>{verdict.note}</bdi>
        </p>
      )}
      <span className="text-xs text-muted-foreground">
        {t('people.givenBy', { name: fsi(verdict.givenByName || verdict.givenBy), at: fsi(when(verdict.givenAt)) })}
      </span>
    </div>
  )
}

/** The control as drawn from its state - exported for the component test. Save stays off until the form can be sent
 * (`verdictProblem`: "Other" needs a note); a refusal stays in the form with its code. */
export function VerdictFormView({
  form,
  reasons,
  busy,
  error,
  lang,
  t,
  onChange,
  onSave,
  onCancel,
}: {
  form: VerdictForm
  reasons: PromotionVerdictReason[]
  busy: boolean
  error: unknown
  lang: CcLang
  t: PpT
  onChange: (form: VerdictForm) => void
  onSave: () => void
  onCancel: () => void
}) {
  const problem = verdictProblem(form, reasons)
  const ready = problem === null && !busy
  const code = error != null ? apiErrorCode(error) : null
  return (
    <div className="flex flex-col gap-3 rounded-md border border-border/60 p-3" data-pp-verdict-form>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-muted-foreground">{t('people.verdictLabel')}</span>
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label={t('people.verdictLabel')}>
          {VERDICT_CODES.map((v) => (
            <Chip key={v} on={form.verdict === v} onClick={() => !busy && onChange({ ...form, verdict: v })} data-pp-verdict-option={v}>
              {t(`people.verdict.${v}`)}
            </Chip>
          ))}
        </div>
      </div>
      <Field label={t('people.reasonLabel')}>
        <Select value={form.reason} onChange={(e) => onChange({ ...form, reason: e.target.value })} disabled={busy} required data-pp-verdict-reason="">
          <option value="">{t('people.reasonPick')}</option>
          {reasons.map((r) => (
            <option key={r.code} value={r.code}>
              {fsi(words(r.nameEn, r.nameAr, lang))}
            </option>
          ))}
        </Select>
      </Field>
      <Field
        label={
          <span className="flex items-baseline justify-between gap-2">
            {t('people.noteLabel')}
            <span className="font-normal tabular-nums text-muted-foreground">
              <Ltr>{formatCount(form.note.trim().length, VERDICT_NOTE_MAX)}</Ltr>
            </span>
          </span>
        }
        hint={t('people.noteHint')}
        error={problem === 'noteTooLong' ? t('people.problem.noteTooLong', { max: fsi(String(VERDICT_NOTE_MAX)) }) : undefined}
      >
        <Textarea value={form.note} onChange={(e) => onChange({ ...form, note: e.target.value })} rows={3} dir="auto" disabled={busy} className="w-full" data-pp-verdict-note="" />
      </Field>
      {problem !== null && problem !== 'noteTooLong' && (
        <p className="text-xs text-muted-foreground" data-pp-verdict-problem={problem}>
          {t(`people.problem.${problem}`)}
        </p>
      )}
      {error != null && (
        <ErrorBanner className="p-2" title={t('people.failed')} message={apiErrorMessage(error, t('people.failedHint'))}>
          {code && (
            <span className="font-mono text-xs" data-pp-verdict-refusal={code}>
              <Ltr>{code}</Ltr>
            </span>
          )}
        </ErrorBanner>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button variant="text" onClick={onCancel} disabled={busy}>
          {t('people.cancel')}
        </Button>
        <Button variant="primary" disabled={!ready} onClick={() => ready && onSave()} data-pp-verdict-save="">
          {busy && <Loader2 className="h-3 w-3 animate-spin" aria-hidden />}
          {busy ? t('people.saving') : t('people.save')}
        </Button>
      </div>
    </div>
  )
}
