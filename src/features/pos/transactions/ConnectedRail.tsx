import { useTranslation } from 'react-i18next'
import { Link2 } from 'lucide-react'
import type { ConsoleAnswer } from './wire'

/**
 * Layout B's start column: the transaction's connected documents (BackOffice spec 4695, glossary "Connected document").
 *
 * 🔌 **1015 plugs in here.** The 4696 door does not serve `connected` yet, so this slice holds the column's place with a
 * sentence. 1015 reads `connected[]` (kind, key, label, state, source, link) off the console answer and lists one row per
 * document, turning each `link` into its route (console / `/oms/delivery/:no` / `/oms/document/:no` / Retail Invoice /
 * IDoc inspector / `/insurance/invoices?q=` / `/nphies/undispense?authId=`); a source answered `unavailable` is shown so.
 */
export default function ConnectedRail(_: { c: ConsoleAnswer }) {
  const { t } = useTranslation('pos-transactions')
  return (
    <section className="flex min-w-0 flex-col gap-2 rounded-lg border border-border/60 bg-card p-3" data-pos-connected="pending">
      <h2 className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        <Link2 className="h-3.5 w-3.5" aria-hidden /> {t('console.connectedTitle')}
      </h2>
      <p className="text-xs text-muted-foreground">{t('console.connectedPending')}</p>
    </section>
  )
}
