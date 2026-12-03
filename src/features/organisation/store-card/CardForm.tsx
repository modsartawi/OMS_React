import { Info } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import Button from '@/core/ui/Button'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import type { StoreCardSave, StoreCardView } from './api'

/**
 * One store's card (BackOffice spec 4682, ticket 4685): the region area. The card editor (`StoreCard:02`) edits and saves;
 * a viewer reads it with the fields read-only and no save. A store with no card yet shows OMS's current values and says
 * so - its first save creates the card. Later tickets add their fields here (4686) and the map pin (4687).
 * Keyed by the caller on the store code, so a new store starts a fresh form.
 */
export default function CardForm({
  card,
  canEdit,
  onSave,
  saving,
}: {
  card: StoreCardView
  canEdit: boolean
  onSave: (save: StoreCardSave) => void
  saving: boolean
}) {
  const { t } = useTranslation('store-card')
  const [regionAreaName, setRegionAreaName] = useState(card.regionAreaName)
  const dirty = regionAreaName.trim() !== card.regionAreaName.trim()

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        if (canEdit && dirty && !saving) onSave({ storeCode: card.storeCode, regionAreaName: regionAreaName.trim() })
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
      <Field label={t('card.regionAreaName')} className="max-w-md">
        <Input
          value={regionAreaName}
          readOnly={!canEdit}
          maxLength={255}
          onChange={(e) => setRegionAreaName(e.target.value)}
        />
      </Field>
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
