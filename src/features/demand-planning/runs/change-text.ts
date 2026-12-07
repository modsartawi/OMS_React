import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { ROUND_TYPES } from '@/core/models/demand-planning-why'
import type { RequestRow } from './changes'
import { num } from './DpGrid'
import type { ProposalView } from './proposal-source'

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
        // The sign is written here, never in the template: a negative uplift (a promotion's, spec 4791) read "+-12.5 %".
        if (r.kind === 'Uplift') return t('changes.percent', { value: `${r.value > 0 ? '+' : ''}${num(r.value, 2)}` })
        if (r.kind === 'List') return t(r.value > 0 ? 'changes.listAdd' : 'changes.listRemove')
        if (r.kind === 'Rounding' || r.kind === 'ZeroStockRounding') {
          const type = ROUND_TYPES[r.value]
          return type ? t(`why.rounding.${type}`, { defaultValue: type }) : num(r.value, 2)
        }
        return num(r.value, 2)
      },
      /** Who proposed it (spec 4791): a person, or the system's source in words; a source the locale does not know shows as its code. */
      proposedBy: (p: ProposalView | null) => (p ? t(`changes.source.${p.source}`, { defaultValue: p.source }) : t('changes.source.person')),
      /** The figure a proposal rests on: the bench's score, the factor (and what it is for), or the bench's note. */
      basis: (p: ProposalView | null) => {
        if (!p) return ''
        const factor = (value: number) => t('changes.basis.percent', { value: `${value > 0 ? '+' : ''}${num(value, 2)}` })
        const subject = p.promotion ? [p.promotion.number, p.promotion.name].filter(Boolean).join(' ') : p.subject
        switch (p.basis) {
          case 'bench':
            return t('changes.basis.bench', {
              proposed: num(p.bench!.emptyShelfProposed),
              today: num(p.bench!.emptyShelfToday),
              proposedDays: num(p.bench!.stockDaysProposed, 1),
              todayDays: num(p.bench!.stockDaysToday, 1),
            })
          case 'factor':
            return subject
              ? t('changes.basis.factorFor', { subject, value: factor(p.factorPercent!) })
              : t('changes.basis.factor', { value: factor(p.factorPercent!) })
          case 'note':
            return t('changes.basis.note', { note: p.note })
          default:
            return t('changes.basis.none')
        }
      },
      effect: (r: Shape) =>
        r.net != null ? t('changes.net', { units: r.net > 0 ? `+${num(r.net)}` : num(r.net) }) : t(`changes.effectState.${r.effect}`, { defaultValue: r.effect ?? '' }),
    }
  }, [t])
}
