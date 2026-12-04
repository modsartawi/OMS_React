import { useState, type FormEvent } from 'react'
import type { CcScope } from '@/core/models/command-center'
import Button from '@/core/ui/Button'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Select from '@/core/ui/Select'
import { fsi } from '@/core/util/bidi'
import type { CcT } from './lang'

/** The regions a category profile can be narrowed to: the server's `region` values (the store dimension's keys). */
export const CC_SCOPE_REGIONS = ['Center', 'East', 'North', 'South', 'West', 'Bahrain'] as const

/** The dropdown's option for a narrowing: `chain`, `region:<key>`, or `store` (also while a pharmacy code is being typed). */
const optionOf = (scope: CcScope, pickingStore: boolean): string =>
  pickingStore || scope.kind === 'store' ? 'store' : scope.kind === 'region' ? `region:${scope.region}` : 'chain'

/**
 * The category profile's filter (oms 949): the chain, a region or one pharmacy. The answer offers no region list (1017,
 * a BackOffice follow-up): the regions are the store dimension's five and Bahrain, named in the page's words; a pharmacy
 * is typed by its code and applied. The page moves
 * the URL to the narrowing (`withScope`), so one request narrows every section together.
 */
export default function ScopeFilter({
  scope,
  regions = CC_SCOPE_REGIONS,
  onChange,
  t,
}: {
  scope: CcScope
  regions?: readonly string[]
  onChange: (scope: CcScope) => void
  t: CcT
}) {
  const [pickingStore, setPickingStore] = useState(scope.kind === 'store')
  const [code, setCode] = useState(scope.kind === 'store' ? scope.storeCode : '')
  const choose = (value: string) => {
    if (value === 'store') return setPickingStore(true)
    setPickingStore(false)
    onChange(value.startsWith('region:') ? { kind: 'region', region: value.slice('region:'.length) } : { kind: 'chain' })
  }
  const apply = (event: FormEvent) => {
    event.preventDefault()
    const storeCode = code.trim()
    if (storeCode) onChange({ kind: 'store', storeCode })
  }
  return (
    <form className="flex flex-wrap items-end gap-2" onSubmit={apply} data-cc-scope={scope.kind}>
      <Field label={t('categoryProfile.scope.label')} className="w-56">
        <Select value={optionOf(scope, pickingStore)} onChange={(e) => choose(e.target.value)}>
          <option value="chain">{t('categoryProfile.scope.chain')}</option>
          {regions.map((region) => (
            <option key={region} value={`region:${region}`}>
              {fsi(t(`regions.name.${region}`, { defaultValue: region }))}
            </option>
          ))}
          <option value="store">{t('categoryProfile.scope.store')}</option>
        </Select>
      </Field>
      {pickingStore && (
        <>
          <Field label={t('categoryProfile.scope.storeCode')} className="w-36">
            <Input value={code} onChange={(e) => setCode(e.target.value)} dir="ltr" className="font-mono" autoComplete="off" />
          </Field>
          <Button type="submit" variant="secondary">
            {t('categoryProfile.scope.apply')}
          </Button>
        </>
      )}
    </form>
  )
}
