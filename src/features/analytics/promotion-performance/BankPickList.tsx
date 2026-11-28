import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { apiErrorMessage } from '@/core/api'
import type { CcLang } from '@/core/models/command-center'
import { foundHref } from '@/core/promotion-performance-routes'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Ltr from '@/core/ui/Ltr'
import StatusBadge from '@/core/ui/StatusBadge'
import { formatRange } from '@/core/util/bidi'
import { searchQuery } from './api'
import { matchKey } from './find'
import type { PpT } from './lang'

/** The kind the pick list asks the search for (BO `PromotionKinds.BankCard`). */
export const BANK_KIND = 'bank_card'

/**
 * The bank card campaigns as a pick list (BackOffice spec 4504 story 6, ticket 4516): every campaign on the bank campaign
 * list (BO `seed_bank_campaigns`, through the search with `kind=bank_card` and no text), with its bank, its days and its
 * channels, each opening its page - so nobody needs to know a campaign's id. Beside the running and recent list, under
 * the find box.
 */
export default function BankPickList({ lang, t }: { lang: CcLang; t: PpT }) {
  const banks = useQuery(searchQuery('', BANK_KIND))
  return (
    <details data-pp-bank-list>
      <summary className="cursor-pointer text-sm text-muted-foreground">{t('bank.title')}</summary>
      {banks.isPending ? (
        <p className="py-2 text-sm text-muted-foreground" role="status">
          {t('bank.loading')}
        </p>
      ) : banks.isError ? (
        <ErrorBanner message={apiErrorMessage(banks.error, t('bank.failed'))} />
      ) : banks.data.matches.length === 0 ? (
        <p className="py-2 text-sm text-muted-foreground">{t('bank.none')}</p>
      ) : (
        <div className="overflow-x-auto pt-2">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border/60 text-xs text-muted-foreground">
                {(['name', 'bank', 'dates', 'channels', 'status'] as const).map((column) => (
                  <th key={column} scope="col" className="px-2 py-1.5 text-start font-medium">
                    {t(`bank.column.${column}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {banks.data.matches.map((found) => (
                <tr key={matchKey(found)} className="border-b border-border/40 last:border-b-0" data-pp-bank-row={found.key}>
                  <td className="px-2 py-1.5">
                    <Link to={foundHref(found, lang)} className="font-medium text-primary underline-offset-2 hover:underline">
                      <bdi>{found.name || found.key}</bdi>
                    </Link>
                  </td>
                  <td className="px-2 py-1.5">
                    <bdi>{found.bank ?? ''}</bdi>
                  </td>
                  <td className="px-2 py-1.5 text-xs">
                    <Ltr>{formatRange(found.validFrom, found.validTo)}</Ltr>
                  </td>
                  <td className="px-2 py-1.5">{found.channels ? t(`bank.channels.${found.channels}`) : t('none')}</td>
                  <td className="px-2 py-1.5">
                    <StatusBadge sev={found.running ? 'go' : 'mute'}>{found.running ? t('status.running') : t('status.ended')}</StatusBadge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </details>
  )
}
