import { useRef, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Camera } from 'lucide-react'
import { ApiError } from '@/core/api'
import { useFvLang, wordingOf } from '@/core/field-visits/lang'
import { answerBlock, scoresOf, type FvDraft } from '@/core/field-visits/visit'
import type { FvItem, FvVisit } from '@/core/models/field-visits'
import Button from '@/core/ui/Button'
import Chip from '@/core/ui/Chip'
import Field from '@/core/ui/Field'
import Ltr from '@/core/ui/Ltr'
import StatusBadge from '@/core/ui/StatusBadge'
import Textarea from '@/core/ui/Textarea'
import { fsi } from '@/core/util/bidi'
import { FV_KEYS, fvApi } from './api'
import { PHOTO_ACCEPT } from './photo'

export const NS = 'field-visits'

/** The finding's width on the server (`FvVisitAnswer.Widths.Finding`). */
export const FINDING_MAX = 400

/** The page's language and translator (`?lang=`), fixed to this namespace. */
export const useFv = () => useFvLang(NS)

/** The reader's access answer; a 404 means the server's switch is off. */
export function useFvAccess() {
  const access = useQuery({ queryKey: FV_KEYS.reach, queryFn: fvApi.reach, retry: false, staleTime: 60_000 })
  const off = access.error instanceof ApiError && access.error.statusCode === 404
  return { access, off }
}

/**
 * The page's root in its language: `dir` and `lang` on it, the language switch on top. Phone first: never wider than the
 * screen, every line wraps, nothing scrolls sideways at 360 px.
 */
export function FvFrame({ children }: { children: ReactNode }) {
  const { lang, dir, t, setLang } = useFv()
  return (
    <div dir={dir} lang={lang} className="mx-auto flex w-full min-w-0 max-w-xl flex-col gap-3 break-words" data-fv-page="">
      <div className="flex flex-wrap items-center justify-end gap-1.5" role="group" aria-label={t('lang.label')}>
        {(['en', 'ar'] as const).map((option) => (
          <Chip key={option} on={lang === option} onClick={() => setLang(option)} lang={option} className="h-9" data-fv-lang={option}>
            {t(`lang.${option}`)}
          </Chip>
        ))}
      </div>
      {children}
    </div>
  )
}

/** "Switched off on this server" (Access answered 404). */
export function FvOff() {
  const { t } = useFv()
  return (
    <p className="rounded-md border border-border p-3 text-sm" data-fv-off="">
      {t('off')}
    </p>
  )
}

/** A big button for one thumb: 48 px high. */
export function ThumbButton({ className = '', ...rest }: Parameters<typeof Button>[0]) {
  return <Button className={`h-12 justify-center text-sm ${className}`} {...rest} />
}

/** The hidden picker behind a photo button: the phone offers its camera or its gallery. */
export function PhotoButton({ onPick, count, waiting, disabled }: { onPick: (file: File) => void; count: number; waiting: number; disabled: boolean }) {
  const { t } = useFv()
  const input = useRef<HTMLInputElement>(null)
  return (
    <div className="flex flex-wrap items-center gap-2">
      <ThumbButton variant="secondary" disabled={disabled} onClick={() => input.current?.click()} data-fv-photo="">
        <Camera className="h-4 w-4" aria-hidden />
        {t('photo.add')}
      </ThumbButton>
      {count + waiting > 0 && (
        <span className="flex flex-wrap gap-x-2 text-xs text-muted-foreground" data-fv-photo-count="">
          <span>{t('photo.count', { n: fsi(String(count + waiting)) })}</span>
          {waiting > 0 && <span>{t('photo.waiting', { n: fsi(String(waiting)) })}</span>}
        </span>
      )}
      <input
        ref={input}
        type="file"
        accept={PHOTO_ACCEPT}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) onPick(file)
        }}
      />
    </div>
  )
}

/**
 * One checklist item: its wording, a compulsory mark, four large score buttons (0, 1, 3, 5 up to its maximum); a score
 * below the maximum opens the finding box and the photo button. An optional item answered can be taken back.
 */
export function ItemCard({
  visit,
  item,
  shown,
  editable,
  flagged,
  photos,
  waitingPhotos,
  onScore,
  onFinding,
  onFindingDone,
  onClear,
  onPhoto,
}: {
  visit: FvVisit
  item: FvItem
  /** The answer as shown: the visitor's draft, else the one waiting to be saved, else the server's. */
  shown: FvDraft
  editable: boolean
  /** The visitor tried to leave while this score has no finding. */
  flagged: boolean
  photos: number
  waitingPhotos: number
  onScore: (score: number) => void
  onFinding: (finding: string) => void
  onFindingDone: () => void
  onClear: () => void
  onPhoto: (file: File) => void
}) {
  const { t, lang } = useFv()
  const below = shown.score !== null && shown.score < item.maxScore
  const blocked = answerBlock(shown, item.maxScore) !== null
  return (
    <article
      className={'flex flex-col gap-2.5 rounded-lg border bg-card p-3 ' + (blocked && flagged ? 'border-danger' : 'border-border')}
      data-fv-item={item.itemKey}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <bdi className="min-w-0 flex-1 text-sm font-medium">{wordingOf(item, lang)}</bdi>
        {item.isCompulsory && (
          <span data-fv-compulsory="">
            <StatusBadge sev="warn">{t('item.compulsory')}</StatusBadge>
          </span>
        )}
      </div>
      <div className="flex gap-2" role="group" aria-label={t('item.scores')}>
        {scoresOf(visit, item).map((score) => (
          <Chip
            key={score}
            on={shown.score === score}
            disabled={!editable}
            onClick={() => onScore(score)}
            aria-label={t('item.scoreLabel', { score: fsi(String(score)), max: fsi(String(item.maxScore)) })}
            className="h-12 min-w-0 flex-1 justify-center text-base font-semibold"
            data-fv-score={score}
          >
            <Ltr>{score}</Ltr>
          </Chip>
        ))}
      </div>
      {below && (
        <>
          <Field
            label={t('item.finding')}
            invalid={blocked}
            error={blocked ? t('item.findingNeeded') : undefined}
          >
            <Textarea
              rows={2}
              maxLength={FINDING_MAX}
              value={shown.finding}
              disabled={!editable}
              onChange={(e) => onFinding(e.target.value)}
              onBlur={onFindingDone}
              placeholder={t('item.findingHint')}
              className="w-full text-base"
              data-fv-finding=""
            />
          </Field>
          <PhotoButton onPick={onPhoto} count={photos} waiting={waitingPhotos} disabled={!editable} />
        </>
      )}
      {!below && photos > 0 && (
        <span className="text-xs text-muted-foreground">{t('photo.count', { n: fsi(String(photos)) })}</span>
      )}
      {editable && !item.isCompulsory && shown.score !== null && (
        <div>
          <Button variant="text" className="h-9" onClick={onClear} data-fv-clear="">
            {t('item.clear')}
          </Button>
        </div>
      )}
    </article>
  )
}
