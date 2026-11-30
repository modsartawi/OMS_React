import { useMemo, useSyncExternalStore, type ReactNode } from 'react'
import { useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Info, Store, UserX } from 'lucide-react'
import type { AnalyticsLabel, AnalyticsQueryResult } from '@/core/models/analytics'
import { saysIn } from '@/core/rules/sentence'
import { reachNoteOf, reachState, type ReachEntry, type ReachState } from './reach'

/**
 * The reach's words on screen (BackOffice spec 4457, ticket 4560): the band under a page's title, the nothing-to-show
 * page, and the reach note under a panel's title. All server text, as sent, in the reader's language (`<bdi>`: free text).
 */

/** The doors whose answers carry the band: the query door (board, report and view panels, the editor) and the catalog preview. */
const REACH_DOORS = new Set(['query', 'catalogPreview'])

/** The analytics answers the page on screen holds (queries with a mounted observer), as `reachState` reads them. */
function pageEntries(client: QueryClient): ReachEntry[] {
  return client
    .getQueryCache()
    .findAll({ queryKey: ['analytics'] })
    .filter((q) => REACH_DOORS.has(String(q.queryKey[1])) && q.getObserversCount() > 0)
    .map((q) =>
      q.state.status === 'error'
        ? { error: q.state.error, at: q.state.errorUpdatedAt }
        : { data: q.state.data, at: q.state.dataUpdatedAt },
    )
}

/** The reach as the page's own answers say it; follows the cache, so it changes as panels land. */
export function useReachState(): ReachState {
  const client = useQueryClient()
  // The page is never rendered on a server: the "server" snapshot (a static render's) reads the cache as the client does.
  const read = () => JSON.stringify(reachState(pageEntries(client)))
  const snapshot = useSyncExternalStore((onChange) => client.getQueryCache().subscribe(onChange), read, read)
  return useMemo(() => JSON.parse(snapshot) as ReachState, [snapshot])
}

/** The band under a page's title, for a restricted reader; nothing for anyone else. */
export default function ReachBand({ state }: { state: ReachState }) {
  return <ReachBandLine band={state.kind === 'band' ? state.band : null} />
}

export function ReachBandLine({ band }: { band: AnalyticsLabel | null }) {
  const { t, i18n } = useTranslation('boards')
  const text = saysIn(band, i18n.language)
  if (!text) return null
  return (
    <p
      className="flex items-center gap-1.5 rounded-md border border-border/60 bg-muted/40 px-3 py-1.5 text-sm text-foreground"
      aria-label={t('reach.bandLabel')}
      data-analytics-reach-band
    >
      <Store className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <bdi>{text}</bdi>
    </p>
  )
}

/** "You are not responsible for any store today": a page with nothing to show, in place of its panels. */
export function NothingToShow({ words }: { words: AnalyticsLabel | null }) {
  const { t, i18n } = useTranslation('boards')
  const text = saysIn(words, i18n.language) || t('reach.nothingToShow')
  return (
    <div className="mx-auto mt-10 max-w-md rounded-lg border border-border/60 bg-card p-6 text-center" role="alert" data-analytics-state="nothing-to-show">
      <UserX className="mx-auto mb-2 h-6 w-6 text-muted-foreground" aria-hidden />
      <div className="text-base font-semibold tracking-tight">{t('reach.nothingToShowTitle')}</div>
      <p className="mt-2 text-sm text-muted-foreground">
        <bdi>{text}</bdi>
      </p>
    </div>
  )
}

/**
 * A page's panels behind its reach (spec 4457 story 19): nothing to show in their place when the reader reaches no
 * store, the panels kept mounted but hidden (a later answer is still read). The board, the report and its print page
 * (4561 review F8: on paper too) all stand behind it.
 */
export function ReachGate({ reach, children }: { reach: ReachState; children?: ReactNode }) {
  return (
    <>
      {reach.kind === 'nothing' && <NothingToShow words={reach.words} />}
      <div className={reach.kind === 'nothing' ? 'hidden' : 'contents'}>{children}</div>
    </>
  )
}

/** A panel's reach note under its title: "Stores in this filter that are not yours are left out." / "None of these stores is yours." */
export function ReachNote({ answer }: { answer: AnalyticsQueryResult | null | undefined }) {
  const { i18n } = useTranslation('boards')
  const note = reachNoteOf(answer)
  if (!note) return null
  return (
    <p className="flex items-start gap-1 text-xs text-muted-foreground" data-analytics-reach-note={note.kind}>
      <Info className="mt-0.5 size-3 shrink-0" aria-hidden />
      <bdi>{saysIn(note.message, i18n.language)}</bdi>
    </p>
  )
}
