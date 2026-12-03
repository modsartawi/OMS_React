import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { apiErrorMessage } from '@/core/api'
import ErrorBanner from '@/core/ui/ErrorBanner'
import AdminLists from './AdminLists'
import ChainSettings from './ChainSettings'
import { stuckCountQuery } from './periods-api'
import type { DutyTabProps } from './tab-props'

/**
 * The Administration tab (oms 1005, BackOffice spec 4456) — the duty administrator's only; the page shell mounts it
 * only for `isDutyAdministrator` (`visibleTabs`), and the lists' door is asked only when `isAdmin`. The proposals stuck
 * at the top (each links to its store), the normal-roster proposals waiting a week or more, and the approval chain
 * per roster kind.
 */
export default function AdministrationTab({ isAdmin, navigate }: DutyTabProps) {
  const { t } = useTranslation('store-duty')
  const lists = useQuery(stuckCountQuery(isAdmin))
  if (!isAdmin) return null
  return (
    <section className="flex flex-col gap-5" data-duty-tab="administration">
      <h2 className="text-base font-semibold">{t('admin.title')}</h2>
      {lists.isError ? (
        <ErrorBanner title={t('admin.loadFailed')} message={apiErrorMessage(lists.error, '')} className="px-3 py-2" />
      ) : !lists.data ? (
        <p className="text-xs text-muted-foreground">{t('admin.loading')}</p>
      ) : (
        <>
          <AdminLists list="stuck" rows={lists.data.stuckAtTop} onOpenStore={(store) => navigate({ tab: 'store', store })} />
          <AdminLists list="weekOld" rows={lists.data.weekOld} />
        </>
      )}
      <ChainSettings />
    </section>
  )
}
