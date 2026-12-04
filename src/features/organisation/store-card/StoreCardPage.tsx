import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/core/api'
import { canEditStoreCard, canViewStoreCard } from '@/core/organisation/access'
import { usePermissions } from '@/core/permissions'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import { useUrlQuery } from '@/core/ui/use-url-query'
import { STORE_CARD_KEY, storeCardApi, type StoreCardSave } from './api'
import type { ListKind } from './card-fields'
import CardForm from './CardForm'
import ClosuresPanel from './ClosuresPanel'
import LifecyclePanel from './LifecyclePanel'
import LocationPin from './LocationPin'
import { storeRowOutcome, type NewStoreRequest } from './new-store'
import NewStoreForm from './NewStoreForm'
import { storeCardQueryFromParams, storeCardQueryToParams } from './store-card-url'

/**
 * The store card (BackOffice spec 4682; ticket 4685 the tracer, 4686 every field): the store list with search, and one
 * store's card - its own fields, its place and its type, the list fields picked from the managed lists. Behind `canViewStoreCard` (`StoreCard:03`, every organisation role and the card editor) on the
 * one permissions answer, failing closed; the save needs `StoreCard:02` (`STORE_CARD_EDITOR`), otherwise the card is
 * read-only. Saved, the card reaches OMS's `StoreArea` through the server's compatibility writer.
 */
export default function StoreCardPage() {
  const { t } = useTranslation('store-card')
  return (
    <ScreenGate can={canViewStoreCard} ns="store-card" title={t('title')} subtitle={t('subtitle')}>
      <StoreCards />
    </ScreenGate>
  )
}

function StoreCards() {
  const { t } = useTranslation('store-card')
  const permissions = usePermissions()
  const canEdit = canEditStoreCard(permissions)
  const client = useQueryClient()
  const { query, update } = useUrlQuery(storeCardQueryFromParams, storeCardQueryToParams)

  const stores = useQuery({
    queryKey: [...STORE_CARD_KEY, 'stores', query.q],
    queryFn: () => storeCardApi.stores(query.q),
    placeholderData: keepPreviousData,
  })
  const card = useQuery({
    queryKey: [...STORE_CARD_KEY, 'card', query.store],
    queryFn: () => storeCardApi.card(query.store ?? ''),
    enabled: query.store != null,
  })
  // Ticket 4686: the managed lists (region, KSA region, city, network, store type), and adding a value to one.
  const lists = useQuery({
    queryKey: [...STORE_CARD_KEY, 'lists'],
    queryFn: () => storeCardApi.lists(),
  })
  const addListValue = useMutation({
    mutationFn: ({ kind, value }: { kind: ListKind; value: string; picked: (value: string) => void }) =>
      storeCardApi.addListValue(kind, value),
    onSuccess: (added, { picked }) => {
      void client.invalidateQueries({ queryKey: [...STORE_CARD_KEY, 'lists'] })
      picked(added.value)
      toast.success(t('card.valueAdded', { value: added.value }))
    },
    onError: (err) => toast.error(apiErrorMessage(err, t('card.addValueFailed'))),
  })
  const save = useMutation({
    mutationFn: (body: StoreCardSave) => storeCardApi.save(body),
    onSuccess: (result) => {
      void client.invalidateQueries({ queryKey: STORE_CARD_KEY })
      if (result.onSaveFailed) toast.warning(t('card.onSaveFailed'))
      else toast.success(result.changedFields.length > 0 ? t('card.saved') : t('card.unchanged'))
    },
    onError: (err) => toast.error(apiErrorMessage(err, t('card.saveFailed'))),
  })

  // Ticket 4691: "New store" - one action creates Store, its card and OMS's StoreArea row; the new store is then opened.
  const [creating, setCreating] = useState(false)
  // Review R9: the new store's template choices - the whole master, its own query, never the list's filtered 500.
  const templates = useQuery({
    queryKey: [...STORE_CARD_KEY, 'templates'],
    queryFn: () => storeCardApi.templates(),
    enabled: creating,
  })
  const newStore = useMutation({
    mutationFn: (body: NewStoreRequest) => storeCardApi.newStore(body),
    onSuccess: (result) => {
      void client.invalidateQueries({ queryKey: STORE_CARD_KEY })
      const outcome = storeRowOutcome(result)
      const values = { code: result.storeCode, machines: result.machines.length }
      if (outcome === 'written') toast.success(t('newStore.created', values))
      else if (outcome === 'reported') toast.warning(t('newStore.rowReported', values))
      else toast.warning(t('newStore.rowFailed', values))
      setCreating(false)
      update((prev) => ({ ...prev, store: result.storeCode }))
    },
    onError: (err) => toast.error(apiErrorMessage(err, t('newStore.createFailed'))),
  })

  return (
    <div className="grid gap-4 md:grid-cols-[minmax(16rem,22rem)_1fr]">
      <section className="flex min-h-0 flex-col gap-2" aria-label={t('list.title')}>
        {canEdit && (
          <div>
            <Button variant="secondary" data-new-store-open onClick={() => setCreating(true)} disabled={creating}>
              <Plus className="size-3.5" aria-hidden />
              {t('newStore.open')}
            </Button>
          </div>
        )}
        <Input
          type="search"
          value={query.q}
          placeholder={t('list.search')}
          aria-label={t('list.search')}
          onChange={(e) => update((prev) => ({ ...prev, q: e.target.value }))}
        />
        {stores.isError && <ErrorBanner title={t('list.loadFailed')} message={apiErrorMessage(stores.error, '')} />}
        <ul className="max-h-[70vh] overflow-y-auto rounded-lg border border-border" data-store-list>
          {stores.data?.length === 0 && <li className="px-3 py-2 text-xs text-muted-foreground">{t('list.empty')}</li>}
          {stores.data?.map((s) => (
            <li key={s.storeCode}>
              <button
                type="button"
                aria-current={s.storeCode === query.store ? 'true' : undefined}
                className={`flex w-full items-baseline gap-2 px-3 py-1.5 text-start text-sm hover:bg-muted ${s.storeCode === query.store ? 'bg-muted font-medium' : ''}`}
                onClick={() => update((prev) => ({ ...prev, store: s.storeCode }))}
              >
                <span className="font-mono text-xs">
                  <Ltr>{s.storeCode}</Ltr>
                </span>
                <span className="min-w-0 flex-1 truncate" title={s.name}>
                  {s.name}
                </span>
                {s.closed && <span className="text-xs text-muted-foreground">{t('list.closed')}</span>}
              </button>
            </li>
          ))}
        </ul>
      </section>
      <section className="min-w-0">
        {creating && canEdit && (
          <NewStoreForm
            templates={templates.data ?? []}
            lists={lists.data ?? []}
            saving={newStore.isPending}
            onCreate={(body) => newStore.mutate(body)}
            onCancel={() => setCreating(false)}
            onAddListValue={(kind, value, picked) => addListValue.mutate({ kind, value, picked })}
          />
        )}
        {!creating && query.store == null && <p className="text-sm text-muted-foreground">{t('card.pick')}</p>}
        {card.isError && <ErrorBanner title={t('card.loadFailed')} message={apiErrorMessage(card.error, '')} />}
        {lists.isError && <ErrorBanner title={t('card.listsFailed')} message={apiErrorMessage(lists.error, '')} />}
        {!creating && card.data && (
          <CardForm
            key={JSON.stringify(card.data)}
            card={card.data}
            lists={lists.data ?? []}
            onAddListValue={(kind, value, picked) => addListValue.mutate({ kind, value, picked })}
            canEdit={canEdit}
            saving={save.isPending}
            onSave={(body) => save.mutate(body)}
          />
        )}
        {/* 4687: the map pin, saved on its own beside the card's fields. */}
        {!creating && card.data && (
          <div className="mt-4">
            <LocationPin key={card.data.storeCode} storeCode={card.data.storeCode} canEdit={canEdit} />
          </div>
        )}
        {/* Ticket 4688: the store's dated open / close, its own panel and doors. */}
        {!creating && query.store != null && card.data && <LifecyclePanel storeCode={card.data.storeCode} canEdit={canEdit} />}
        {/* Ticket 4690: the store's temporary closures (record only), its own panel and doors. */}
        {!creating && query.store != null && card.data && <ClosuresPanel storeCode={card.data.storeCode} canEdit={canEdit} />}
      </section>
    </div>
  )
}
