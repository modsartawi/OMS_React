import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import Button from '@/core/ui/Button'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Select from '@/core/ui/Select'
import { CARD_FIELDS, type CardField, type ListValue, type TextKey } from './card-fields'
import { CardFieldControl, type AddListValue } from './CardForm'
import {
  emptyNewStore,
  newStoreBody,
  newStoreProblems,
  STORE_CODE_LENGTH,
  templateOptions,
  type NewStoreForm as Form,
  type NewStoreProblem,
  type NewStoreRequest,
} from './new-store'

/**
 * "New store" on the store card page (BackOffice spec 4682, ticket 4691), for the card editor (`StoreCard:02`) only: the code,
 * the template store whose till settings, payment types and machines are copied, the planned open date, the card's fields
 * (the same controls as the card, list fields from the managed lists) and an optional location. One request creates the
 * store, its card and OMS's `StoreArea` row; the store then appears in store lists and to the channels from its open date,
 * and is placed on the hierarchy board there.
 */
export default function NewStoreForm({
  templates,
  lists,
  saving,
  onCreate,
  onCancel,
  onAddListValue,
}: {
  templates: readonly { storeCode: string; name: string }[]
  lists: readonly ListValue[]
  saving: boolean
  onCreate: (body: NewStoreRequest) => void
  onCancel: () => void
  onAddListValue: AddListValue
}) {
  const { t } = useTranslation('store-card')
  const [form, setForm] = useState<Form>(emptyNewStore)
  const [tried, setTried] = useState(false)
  const [templateSearch, setTemplateSearch] = useState('')
  const problems = newStoreProblems(form)
  const problem = (...keys: NewStoreProblem[]) => {
    const found = tried ? problems.find((p) => keys.includes(p)) : undefined
    return found ? t(`newStore.problem.${found}`) : undefined
  }
  const set = (patch: Partial<Form>) => setForm((f) => ({ ...f, ...patch }))
  const setText = (key: TextKey, value: string) => setForm((f) => ({ ...f, draft: { ...f.draft, [key]: value } }))
  const setFlag = (value: boolean) => setForm((f) => ({ ...f, draft: { ...f.draft, wasfatyRefill: value } }))

  const group = (name: CardField['group']) => (
    <fieldset className="grid gap-3 sm:grid-cols-2" data-card-group={name}>
      <legend className="mb-1 text-xs font-semibold text-muted-foreground">{t(`card.group.${name}`)}</legend>
      {CARD_FIELDS.filter((f) => f.group === name).map((f) => (
        <CardFieldControl
          key={f.key}
          field={f}
          draft={form.draft}
          lists={lists}
          canEdit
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
      data-new-store-form
      onSubmit={(e) => {
        e.preventDefault()
        setTried(true)
        if (problems.length === 0 && !saving) onCreate(newStoreBody(form))
      }}
    >
      <h2 className="text-sm font-semibold">{t('newStore.title')}</h2>
      <p className="text-xs text-muted-foreground">{t('newStore.hint')}</p>
      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="mb-1 text-xs font-semibold text-muted-foreground">{t('newStore.group')}</legend>
        <Field label={t('newStore.storeCode')} error={problem('storeCode', 'storeCodeInvalid')}>
          <Input
            data-new-store="storeCode"
            dir="ltr"
            maxLength={STORE_CODE_LENGTH}
            value={form.storeCode}
            onChange={(e) => set({ storeCode: e.target.value })}
          />
        </Field>
        <Field label={t('newStore.templateStore')} hint={t('newStore.templateHint')} error={problem('templateStore')}>
          <Input
            type="search"
            data-new-store="templateSearch"
            value={templateSearch}
            placeholder={t('newStore.templateSearch')}
            aria-label={t('newStore.templateSearch')}
            onChange={(e) => setTemplateSearch(e.target.value)}
          />
          <Select data-new-store="templateStore" value={form.templateStore} onChange={(e) => set({ templateStore: e.target.value })}>
            <option value="">{t('card.none')}</option>
            {templateOptions(templates, templateSearch, form.templateStore).map((s) => (
              <option key={s.storeCode} value={s.storeCode}>
                {`${s.storeCode} · ${s.name}`}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('newStore.openDate')} hint={t('newStore.openDateHint')} error={problem('openDate')}>
          <Input data-new-store="openDate" type="date" dir="ltr" value={form.openDate} onChange={(e) => set({ openDate: e.target.value })} />
        </Field>
        <div />
        <Field label={t('location.latitude')} error={problem('location')}>
          <Input data-new-store="latitude" dir="ltr" inputMode="decimal" value={form.latitude} onChange={(e) => set({ latitude: e.target.value })} />
        </Field>
        <Field label={t('location.longitude')}>
          <Input data-new-store="longitude" dir="ltr" inputMode="decimal" value={form.longitude} onChange={(e) => set({ longitude: e.target.value })} />
        </Field>
      </fieldset>
      {tried && problems.includes('name') && (
        <p role="alert" className="text-xs text-danger-800">
          {t('newStore.problem.name')}
        </p>
      )}
      {group('store')}
      {group('place')}
      {group('type')}
      <div className="flex gap-2">
        <Button type="submit" data-new-store-create disabled={saving}>
          {saving ? t('newStore.creating') : t('newStore.create')}
        </Button>
        <Button variant="secondary" onClick={onCancel} disabled={saving}>
          {t('newStore.cancel')}
        </Button>
      </div>
    </form>
  )
}
