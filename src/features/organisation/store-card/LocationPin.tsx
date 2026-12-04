import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/core/api'
import LazyMapPanel from '@/core/map/LazyMapPanel'
import type { MapPin, MapPlace, MapPoint } from '@/core/map/map-panel'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import { STORE_CARD_KEY, storeCardApi, type StoreCardLocation } from './api'
import { locationSave, pinEditable, pinMoved, pinOf, typedFrom, typedOf, type TypedPoint } from './location-pin'

/** The pin's colour: the map's one-place pin (the sourcing simulator's customer). */
const PIN_INK = '--map-customer'
/** The pin's map draws no store points: one stable empty list, so the map never restarts for it. */
const NO_POINTS: readonly MapPoint[] = []

/**
 * The store's location on its card (BackOffice spec 4682, ticket 4687): the app's on-demand Google map
 * (`@/core/map/LazyMapPanel`, its code and Google's script fetched only when this section is on screen) with the pin, and
 * the latitude / longitude beside it - one point (`./location-pin`). The card editor drops, drags or clicks the pin, or
 * types the two numbers, and saves the location on its own (`POST StoreCardWeb/Location`): `Store` and, through the
 * compatibility writer, `StoreArea`'s GPS columns. A viewer sees the pin and the numbers, read-only. With no map key, or a
 * map that cannot draw, the typed numbers still save.
 */
export default function LocationPin({ storeCode, canEdit }: { storeCode: string; canEdit: boolean }) {
  const { t } = useTranslation('store-card')
  const location = useQuery({
    queryKey: [...STORE_CARD_KEY, 'location', storeCode],
    queryFn: () => storeCardApi.location(storeCode),
  })
  return (
    <section className="flex flex-col gap-2" aria-label={t('location.title')} data-card-location>
      <h3 className="text-sm font-semibold">{t('location.title')}</h3>
      {location.isError && <ErrorBanner title={t('location.loadFailed')} message={apiErrorMessage(location.error, '')} />}
      {location.data && (
        <LocationForm
          key={`${location.data.storeCode}|${location.data.latitude}|${location.data.longitude}`}
          location={location.data}
          canEdit={canEdit}
        />
      )}
    </section>
  )
}

export function LocationForm({ location, canEdit: editor }: { location: StoreCardLocation; canEdit: boolean }) {
  const { t } = useTranslation('store-card')
  // Review R2: the pin is saved only once the server takes it; until then the editor sees it read-only, with why.
  const canEdit = pinEditable(editor, location)
  const notYet = editor && !location.canSavePin
  const client = useQueryClient()
  const [typed, setTyped] = useState<TypedPoint>(() => typedFrom(location))
  const [cannotDraw, setCannotDraw] = useState(false)
  // The pin follows the fields' last good point; a half-typed field leaves it where it was.
  const [shown, setShown] = useState<MapPlace | null>(() => pinOf(typed))
  const pinLabel = t('location.pin')
  const pin = useMemo<MapPin | null>(
    () => (shown ? { lat: shown.lat, lon: shown.lon, ink: PIN_INK, label: pinLabel } : null),
    [shown?.lat, shown?.lon, pinLabel], // eslint-disable-line react-hooks/exhaustive-deps -- by value: a new object with the same point must not restart the map
  )

  const save = useMutation({
    mutationFn: () => {
      const body = locationSave(location.storeCode, typed)
      if (!body) throw new Error(t('location.invalid'))
      return storeCardApi.saveLocation(body)
    },
    onSuccess: (result) => {
      void client.invalidateQueries({ queryKey: STORE_CARD_KEY })
      if (result.onSaveFailed) toast.warning(t('card.onSaveFailed'))
      else toast.success(result.changedFields.length > 0 ? t('location.saved') : t('card.unchanged'))
    },
    onError: (err) => toast.error(apiErrorMessage(err, t('location.saveFailed'))),
  })

  const place = (p: MapPlace) => {
    const next = typedOf(p)
    setTyped(next)
    setShown(pinOf(next))
  }
  const type = (next: TypedPoint) => {
    setTyped(next)
    const p = pinOf(next)
    if (p) setShown(p)
  }
  const bad = (typed.lat.trim() !== '' || typed.lng.trim() !== '') && pinOf(typed) == null
  const dirty = pinMoved(location, typed)

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        if (canEdit && dirty && !save.isPending) save.mutate()
      }}
    >
      {canEdit && <p className="text-xs text-muted-foreground">{cannotDraw ? t('location.cannotDraw') : t('location.hint')}</p>}
      {notYet && (
        <p className="text-xs text-muted-foreground" data-location-not-yet>
          {t('location.notYet')}
        </p>
      )}
      <LazyMapPanel
        points={NO_POINTS}
        pin={pin}
        groupNearby={false}
        maps={location.maps}
        ariaLabel={t('location.mapLabel')}
        onPlace={canEdit ? place : undefined}
        onPinMoved={canEdit ? place : undefined}
        onDrawn={() => setCannotDraw(false)}
        onCannotDraw={() => setCannotDraw(true)}
        className="h-72 w-full"
      />
      <div className="flex flex-wrap items-end gap-3">
        <Field label={t('location.latitude')} invalid={bad} className="w-40">
          <Input
            dir="ltr"
            inputMode="decimal"
            className="font-mono"
            value={typed.lat}
            readOnly={!canEdit}
            onChange={(e) => type({ ...typed, lat: e.target.value })}
            data-location-field="lat"
          />
        </Field>
        <Field label={t('location.longitude')} invalid={bad} className="w-40">
          <Input
            dir="ltr"
            inputMode="decimal"
            className="font-mono"
            value={typed.lng}
            readOnly={!canEdit}
            onChange={(e) => type({ ...typed, lng: e.target.value })}
            data-location-field="lng"
          />
        </Field>
        {canEdit && (
          <Button type="submit" variant="secondary" data-location-save disabled={!dirty || save.isPending}>
            {save.isPending ? t('card.saving') : t('location.save')}
          </Button>
        )}
      </div>
      {bad && <p className="text-xs text-danger-800">{t('location.invalid')}</p>}
      {location.latitude == null && <p className="text-xs text-muted-foreground">{t('location.none')}</p>}
    </form>
  )
}
