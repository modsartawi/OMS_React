import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { apiErrorMessage } from '@/core/api'
import type { StoreList } from '@/core/models/demand-planning'
import { notify } from '@/core/services/notify'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Select from '@/core/ui/Select'
import { fsi } from '@/core/util/bidi'
import { LISTS_KEY, runsApi } from './api'
import { LIST_NAME_MAX, listNameBlock, listText } from './runs'

const NS = 'demand-planning-runs'

/**
 * A planner's saved store lists (oms 1019, BackOffice 4704): pick one to fill the paste box, save the pasted stores as a
 * list, rename or change the one picked, delete it (asked once). The server keeps each list its owner's alone.
 */
export default function StoreLists({ stores, onPick }: { stores: readonly string[]; onPick: (text: string) => void }) {
  const { t } = useTranslation(NS)
  const client = useQueryClient()
  const [picked, setPicked] = useState('')
  const [name, setName] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)

  const lists = useQuery({ queryKey: LISTS_KEY, queryFn: () => runsApi.lists(), staleTime: 60_000 })
  const all = lists.data ?? []
  const current = all.find((l) => l.listId === picked) ?? null
  const asNew = listNameBlock(name, all)
  const asChange = current ? listNameBlock(name, all, current.listId) : 'empty'

  const done = (list: StoreList | null, message: string) => {
    void client.invalidateQueries({ queryKey: LISTS_KEY })
    setPicked(list?.listId ?? '')
    setName(list?.name ?? '')
    setConfirmDelete(false)
    notify.success(message)
  }
  const create = useMutation({
    mutationFn: () => runsApi.createList({ name: name.trim(), stores: [...stores] }),
    onSuccess: (l) => done(l, t('lists.saved', { name: fsi(l.name) })),
  })
  const update = useMutation({
    mutationFn: () => runsApi.updateList(picked, { name: name.trim(), stores: [...stores] }),
    onSuccess: (l) => done(l, t('lists.changed', { name: fsi(l.name) })),
  })
  const remove = useMutation({
    mutationFn: () => runsApi.deleteList(picked),
    onSuccess: () => done(null, t('lists.deleted')),
  })
  const failed = create.error ?? update.error ?? remove.error
  const busy = create.isPending || update.isPending || remove.isPending

  return (
    <div className="flex flex-col gap-2" data-dp-lists="">
      <div className="flex flex-wrap items-end gap-3">
        <Field label={t('lists.pick')}>
          <Select
            value={picked}
            onChange={(e) => {
              const list = all.find((l) => l.listId === e.target.value) ?? null
              setPicked(e.target.value)
              setName(list?.name ?? '')
              setConfirmDelete(false)
              if (list) onPick(listText(list.stores))
            }}
            data-dp-list=""
          >
            <option value="">{all.length === 0 ? t('lists.none') : t('lists.choose')}</option>
            {all.map((l) => (
              <option key={l.listId} value={l.listId}>
                {t('lists.option', { name: fsi(l.name), n: fsi(String(l.stores.length)) })}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('lists.name')}>
          <Input value={name} maxLength={LIST_NAME_MAX} onChange={(e) => setName(e.target.value)} dir="auto" data-dp-list-name="" />
        </Field>
        <Button variant="secondary" onClick={() => create.mutate()} disabled={busy || asNew !== null || stores.length === 0} data-dp-list-save="">
          {t('lists.saveNew')}
        </Button>
        {current && (
          <>
            <Button variant="secondary" onClick={() => update.mutate()} disabled={busy || asChange !== null || stores.length === 0} data-dp-list-change="">
              {t('lists.change')}
            </Button>
            {confirmDelete ? (
              <Button variant="danger" onClick={() => remove.mutate()} disabled={busy} data-dp-list-delete-confirm="">
                {t('lists.deleteConfirm', { name: fsi(current.name) })}
              </Button>
            ) : (
              <Button variant="danger-outlined" onClick={() => setConfirmDelete(true)} disabled={busy} data-dp-list-delete="">
                {t('lists.delete')}
              </Button>
            )}
          </>
        )}
      </div>
      {name.trim() !== '' && asNew === 'taken' && !current && <span className="text-xs text-muted-foreground">{t('lists.taken')}</span>}
      {lists.isError && <ErrorBanner className="p-2.5" message={apiErrorMessage(lists.error, t('lists.failed'))} />}
      {failed && <ErrorBanner className="p-2.5" message={apiErrorMessage(failed, t('lists.failed'))} />}
    </div>
  )
}
