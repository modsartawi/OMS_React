import { apiErrorData } from '@/core/api'
import type { CcLang } from '@/core/models/command-center'
import type { AnalyticsLabel } from '@/core/models/analytics'
import { saysIn } from '@/core/rules/sentence'

/**
 * The Command Center for a reader restricted to the stores they reach (BackOffice spec 4457, server 4555; web 4561).
 * The words are the server's, in EN and AR; the page picks its own language (`?lang=`), never the app's.
 */

/** A refusal's own words in `lang` (`data.message { en, ar }`: "That store is not one of yours.", nothing to show), or null. */
export function refusalWordsIn(err: unknown, lang: CcLang): string | null {
  const data = apiErrorData(err)
  const message = data && typeof data === 'object' ? (data as { message?: unknown }).message : null
  if (!message || typeof message !== 'object') return null
  const m = message as Partial<AnalyticsLabel>
  return saysIn({ en: typeof m.en === 'string' ? m.en : '', ar: typeof m.ar === 'string' ? m.ar : '' }, lang) || null
}

/** "Showing your 2 stores (Patch 7)" under the title, for a restricted reader; nothing for head office (`band` null). */
export function CcBand({ band, lang }: { band: AnalyticsLabel | null | undefined; lang: CcLang }) {
  const text = saysIn(band, lang)
  if (!text) return null
  return (
    <p className="self-start rounded-md border border-border/60 bg-muted/40 px-3 py-1.5 text-sm text-foreground" data-cc-band>
      <bdi>{text}</bdi>
    </p>
  )
}
