import { useTranslation } from 'react-i18next'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import { fsi } from '@/core/util/bidi'
import type { DutyStaffing } from './duty-store'
import { staffingValid } from './week'

export interface StaffingInputsProps {
  staffing: DutyStaffing
  onChange: (staffing: DutyStaffing) => void
  readOnly?: boolean
}

const FIELDS: { key: keyof DutyStaffing; step: number; max?: number }[] = [
  { key: 'pharmacistsDay', step: 1 },
  { key: 'hoursPerPharmacistDay', step: 0.5, max: 24 },
  { key: 'pharmacistsFriday', step: 1 },
  { key: 'hoursPerPharmacistFriday', step: 0.5, max: 24 },
  { key: 'overlapHours', step: 0.5, max: 24 },
]

/**
 * Staffing beside the week (oms 1003): pharmacists needed and hours per pharmacist, on an ordinary day and on Friday,
 * and the optional overlap. The counts are whole numbers; hours and the overlap are 0 to 24 (`DutyStaffingInvalid`).
 */
export default function StaffingInputs({ staffing, onChange, readOnly = false }: StaffingInputsProps) {
  const { t } = useTranslation('store-duty')
  const valid = staffingValid(staffing)
  const covers = staffing.pharmacistsDay * staffing.hoursPerPharmacistDay
  return (
    <fieldset className="flex flex-col gap-2" data-staffing="">
      <legend className="text-sm font-semibold">{t('week.staffing.title')}</legend>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {FIELDS.map((f) => (
          <Field key={f.key} label={t(`week.staffing.${f.key}`)}>
            <Input
              type="number"
              min={0}
              max={f.max}
              step={f.step}
              dir="ltr"
              value={staffing[f.key]}
              disabled={readOnly}
              onChange={(e) => onChange({ ...staffing, [f.key]: e.target.value === '' ? 0 : Number(e.target.value) })}
              data-staffing-field={f.key}
            />
          </Field>
        ))}
      </div>
      {valid ? (
        <p className="text-xs text-muted-foreground">{t('week.staffing.covers', { hours: fsi(covers) })}</p>
      ) : (
        <p className="text-xs text-danger" role="alert">
          {t('store.refusal.DutyStaffingInvalid')}
        </p>
      )}
    </fieldset>
  )
}
