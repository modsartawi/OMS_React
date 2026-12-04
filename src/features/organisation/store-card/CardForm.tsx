import { Info, Plus } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { fsi } from '@/core/util/bidi'
import Button from '@/core/ui/Button'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import Select from '@/core/ui/Select'
import type { StoreCardSave, StoreCardView } from './api'
import {
  CARD_FIELDS,
  changesOf,
  draftOf,
  listOptions,
  newListValue,
  type CardDraft,
  type CardField,
  type ListKind,
  type ListValue,
  type TextKey,
} from './card-fields'

/** Adds a value to a list on the server; `picked` is called with the list's spelling once it is there. */
export type AddListValue = (kind: ListKind, value: string, picked: (value: string) => void) => void

/**
 * One store's card (BackOffice spec 4682; 4685 the region area, 4686 every other field): the store's own fields (name,
 * address, phones - saved to `Store`), its place and its type (saved to the card, reaching OMS's `StoreArea`). Region, KSA
 * region, city, network and store type are picked from managed lists; the card editor can add a value to a list beside its
 * picker. A save sends only the changed fields. A viewer reads the card with every field read-only and no save. A store
 * with no card yet shows OMS's current values and says so - its first save creates the card. Later tickets add their own
 * blocks below the field groups (4687 the map pin, 4688 the dated open / close). Keyed by the caller on the store and its
 * values, so a saved card starts a fresh form.
 */
export default function CardForm({
  card,
  lists,
  canEdit,
  onSave,
  onAddListValue,
  saving,
}: {
  card: StoreCardView
  lists: readonly ListValue[]
  canEdit: boolean
  onSave: (save: StoreCardSave) => void
  onAddListValue: AddListValue
  saving: boolean
}) {
  const { t } = useTranslation('store-card')
  const [draft, setDraft] = useState<CardDraft>(() => draftOf(card))
  const save = changesOf(card, draft)
  const dirty = Object.keys(save).length > 1
  const setText = (key: TextKey, value: string) => setDraft((d) => ({ ...d, [key]: value }))
  const setFlag = (value: boolean) => setDraft((d) => ({ ...d, wasfatyRefill: value }))

  const group = (name: CardField['group']) => (
    <fieldset className="grid gap-3 sm:grid-cols-2" data-card-group={name}>
      <legend className="mb-1 text-xs font-semibold text-muted-foreground">{t(`card.group.${name}`)}</legend>
      {CARD_FIELDS.filter((f) => f.group === name).map((f) => (
        <CardFieldControl
          key={f.key}
          field={f}
          draft={draft}
          lists={lists}
          canEdit={canEdit}
          onText={setText}
          onFlag={setFlag}
          onAddListValue={onAddListValue}
        />
      ))}
    </fieldset>
  )

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        if (canEdit && dirty && !saving) onSave(save)
      }}
    >
      <h2 className="text-sm font-semibold">
        <Ltr>{card.storeCode}</Ltr> · {card.name}
      </h2>
      {!canEdit && (
        <p role="status" data-card-banner="viewer" className="flex items-start gap-2 rounded-lg border border-attention-border bg-attention-050 px-3 py-2 text-xs text-attention-800">
          <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          <span>{t('card.viewer')}</span>
        </p>
      )}
      {!card.hasCard && (
        <p data-card-unsaved className="text-xs text-muted-foreground">
          {t('card.unsaved')}
        </p>
      )}
      {group('store')}
      {group('place')}
      {group('type')}
      {canEdit && (
        <div>
          <Button type="submit" data-card-save disabled={!dirty || saving}>
            {saving ? t('card.saving') : t('card.save')}
          </Button>
        </div>
      )}
    </form>
  )
}

/** One field's control (4691: the new-store form draws the same controls). */
export function CardFieldControl({
  field,
  draft,
  lists,
  canEdit,
  onText,
  onFlag,
  onAddListValue,
}: {
  field: CardField
  draft: CardDraft
  lists: readonly ListValue[]
  canEdit: boolean
  onText: (key: TextKey, value: string) => void
  onFlag: (value: boolean) => void
  onAddListValue: AddListValue
}) {
  const { t } = useTranslation('store-card')
  const label = t(`card.field.${field.key}`)

  if (field.key === 'wasfatyRefill') {
    return (
      <Field label={label}>
        <Select
          data-card-field={field.key}
          value={draft.wasfatyRefill ? 'yes' : 'no'}
          disabled={!canEdit}
          onChange={(e) => onFlag(e.target.value === 'yes')}
        >
          <option value="yes">{t('card.yes')}</option>
          <option value="no">{t('card.no')}</option>
        </Select>
      </Field>
    )
  }

  const key = field.key
  if (field.kind === 'list' && field.list) {
    const kind = field.list
    return (
      <div className="flex flex-col gap-1">
        <Field label={label}>
          <Select data-card-field={key} value={draft[key]} disabled={!canEdit} onChange={(e) => onText(key, e.target.value)}>
            <option value="">{t('card.none')}</option>
            {listOptions(lists, kind, draft[key]).map((o) => (
              <option key={o.value} value={o.value}>
                {fsi(o.value) + (o.retired ? ` (${t('card.retired')})` : o.unlisted ? ` (${t('card.unlisted')})` : '')}
              </option>
            ))}
          </Select>
        </Field>
        {canEdit && (
          <AddToList kind={kind} label={label} lists={lists} onPick={(value) => onText(key, value)} onAdd={onAddListValue} />
        )}
      </div>
    )
  }

  return (
    <Field label={label}>
      <Input
        data-card-field={key}
        dir={field.code ? 'ltr' : 'auto'}
        value={draft[key]}
        readOnly={!canEdit}
        maxLength={field.maxLength}
        onChange={(e) => onText(key, e.target.value)}
      />
    </Field>
  )
}

/** The card editor's "add to the list" under a picker: picks the list's own spelling when it already holds the value. */
function AddToList({
  kind,
  label,
  lists,
  onPick,
  onAdd,
}: {
  kind: ListKind
  label: string
  lists: readonly ListValue[]
  onPick: (value: string) => void
  onAdd: AddListValue
}) {
  const { t } = useTranslation('store-card')
  const [typed, setTyped] = useState('')
  const add = () => {
    const next = newListValue(lists, kind, typed)
    if (next.action === 'blank') return
    if (next.action === 'pick') onPick(next.value)
    else onAdd(kind, next.value, onPick)
    setTyped('')
  }
  return (
    <div className="flex items-center gap-1.5" data-list-add={kind}>
      <Input
        value={typed}
        aria-label={t('card.addValueTo', { list: label })}
        placeholder={t('card.newValue')}
        onChange={(e) => setTyped(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            add()
          }
        }}
      />
      <Button variant="secondary" onClick={add} disabled={typed.trim() === ''}>
        <Plus className="size-3.5" aria-hidden />
        {t('card.addValue')}
      </Button>
    </div>
  )
}
