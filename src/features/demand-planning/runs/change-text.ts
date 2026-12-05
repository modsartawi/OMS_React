import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { ROUND_TYPES } from '@/core/models/demand-planning-why'
import type { RequestRow } from './changes'
import { num } from './DpGrid'

const NS = 'demand-planning-runs'

/** The part of a request (or one of its rules) the words are built from. */
type Shape = Pick<RequestRow, 'kind' | 'storeScope' | 'storeKey' | 'itemScope' | 'itemKey' | 'from' | 'to' | 'value'> &
  Partial<Pick<RequestRow, 'action' | 'effect' | 'net'>>

/**
 * The words of a change request's row and rules (oms 1033): its kind and action, the items, the stores, the period, the
 * value and its effect. Kinds, scopes and roundings reuse Why this quantity's keys; a code the locale does not know shows
 * as itself.
 */
export function useChangeText() {
  const { t } = useTranslation(NS)
  return useMemo(() => {
    const kind = (k: string) => t(`changes.kind.${k}`, { defaultValue: t(`why.kind.${k}`, { defaultValue: k }) })
    return {
      kind,
      change: (r: Shape) => t('changes.changeOf', { kind: kind(r.kind), action: t(`changes.action.${r.action}`, { defaultValue: r.action ?? '' }) }),
      what: (r: Shape) => (r.itemScope ? t(`why.itemScope.${r.itemScope}`, { key: r.itemKey, defaultValue: r.itemScope }) : ''),
      where: (r: Shape) => (r.storeScope ? t(`why.storeScope.${r.storeScope}`, { key: r.storeKey, defaultValue: r.storeScope }) : ''),
      period: (r: Shape) => t('changes.period', { from: r.from || t('changes.always'), to: r.to || t('changes.noEnd') }),
      value: (r: Shape) => {
        if (r.kind === 'Block') return ''
        if (r.kind === 'Uplift') return t('changes.percent', { value: num(r.value, 2) })
        if (r.kind === 'List') return t(r.value > 0 ? 'changes.listAdd' : 'changes.listRemove')
        if (r.kind === 'Rounding' || r.kind === 'ZeroStockRounding') {
          const type = ROUND_TYPES[r.value]
          return type ? t(`why.rounding.${type}`, { defaultValue: type }) : num(r.value, 2)
        }
        return num(r.value, 2)
      },
      effect: (r: Shape) =>
        r.net != null ? t('changes.net', { units: r.net > 0 ? `+${num(r.net)}` : num(r.net) }) : t(`changes.effectState.${r.effect}`, { defaultValue: r.effect ?? '' }),
    }
  }, [t])
}
