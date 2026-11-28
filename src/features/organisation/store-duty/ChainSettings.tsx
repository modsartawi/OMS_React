import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/core/api'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Ltr from '@/core/ui/Ltr'
import { formatDateTime } from '@/core/util/date-format'
import { appliesAtOnce, chainBodies, chainDraft, OPS_CHAIN_LEVELS, toggleLevel, type ChainDraft } from './chain'
import PeriodRefusalBanner from './PeriodRefusalBanner'
import { CHAIN_KEY, chainQuery, periodsApi } from './periods-api'
import { DUTY_KINDS, type DutyChainView } from './wire'

/**
 * The approval chain per roster kind (oms 1005; `GET/POST StoreDutyWeb/Chain`, the post the duty administrator's):
 * a checkbox per Operations level, shown nearest first like the server stores it; an empty chain applies at once.
 * Only the kinds that changed are posted. Changes apply to new proposals only.
 */
export default function ChainSettings() {
  const { t } = useTranslation('store-duty')
  const chain = useQuery(chainQuery())
  if (chain.isError)
    return <ErrorBanner title={t('admin.loadFailed')} message={apiErrorMessage(chain.error, '')} className="px-3 py-2" />
  if (!chain.data) return <p className="text-xs text-muted-foreground">{t('admin.loading')}</p>
  return <ChainForm key={chain.dataUpdatedAt} views={chain.data} />
}

function ChainForm({ views }: { views: DutyChainView[] }) {
  const { t } = useTranslation('store-duty')
  const client = useQueryClient()
  const [draft, setDraft] = useState<ChainDraft>(() => chainDraft(views))
  const bodies = chainBodies(draft, views)

  const save = useMutation({
    mutationFn: async () => {
      for (const body of bodies) await periodsApi.setChain(body)
    },
    onSuccess: () => toast.success(t('admin.chain.saved')),
    onSettled: () => void client.invalidateQueries({ queryKey: CHAIN_KEY }),
  })

  return (
    <section className="flex flex-col gap-3" data-chain-settings="">
      <div>
        <h3 className="text-sm font-semibold">{t('admin.chain.title')}</h3>
        <p className="text-xs text-muted-foreground">{t('admin.chain.hint')}</p>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        {DUTY_KINDS.map((kind) => {
          const view = views.find((v) => v.kindCode === kind)
          const levels = draft[kind]
          return (
            <fieldset key={kind} className="flex flex-col gap-2 rounded-lg border border-border p-3" data-chain-kind={kind}>
              <legend className="px-1 text-xs font-semibold">{t(`admin.kind.${kind}`)}</legend>
              {OPS_CHAIN_LEVELS.map((level) => (
                <label key={level} className="inline-flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={levels.includes(level)}
                    disabled={save.isPending}
                    onChange={() => setDraft((d) => toggleLevel(d, kind, level))}
                    data-chain-level={level}
                  />
                  {t(`admin.level.${level}`)}
                </label>
              ))}
              <p className="text-xs text-muted-foreground" data-chain-order={levels.join(',')}>
                {appliesAtOnce(levels)
                  ? t('admin.chain.atOnce')
                  : t('admin.chain.order', { levels: levels.map((l) => t(`admin.level.${l}`)).join(' › ') })}
              </p>
              {view?.updatedBy && (
                <p className="text-xs text-muted-foreground">
                  {t('admin.chain.updated')} <bdi>{view.updatedBy}</bdi> <Ltr>{formatDateTime(view.updatedTime)}</Ltr>
                </p>
              )}
            </fieldset>
          )
        })}
      </div>
      <div className="flex items-center gap-2">
        <Button onClick={() => save.mutate()} disabled={bodies.length === 0 || save.isPending} data-chain-save="">
          {t('admin.chain.save')}
        </Button>
        {bodies.length > 0 && (
          <Button variant="text" onClick={() => setDraft(chainDraft(views))} disabled={save.isPending}>
            {t('admin.chain.reset')}
          </Button>
        )}
      </div>
      {save.isError && <PeriodRefusalBanner error={save.error} />}
    </section>
  )
}
