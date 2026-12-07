import { useState, type FormEvent, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { apiErrorMessage } from '@/core/api'
import type { DpWhyView } from '@/core/models/demand-planning-why'
import { ROUND_TYPES } from '@/core/models/demand-planning-why'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import StatusBadge from '@/core/ui/StatusBadge'
import { formatPair, fsi } from '@/core/util/bidi'
import { canOpenDemandPlanning } from './access'
import { num } from './DpGrid'
import RequestLink from './RequestLink'
import { dayOf, switchedOff } from './supply'
import { calculationSteps, lineState, noLineReason, NOT_CARRIED, progressStages, settingRows, whyHref, whyQuery, type SetBy, type Stage, type Step } from './why'
import { WHY_KEY, whyApi } from './why-api'
import { averageNote, shelfNote, speedClassOf } from './forecast-why'
import SpeedClassName from './SpeedClassName'

const NS = 'demand-planning-runs'

/**
 * Demand planning — why this quantity (oms 1030, BackOffice 4726): for a store, an item and a run day, the line step by
 * step, each setting with the rule that set it and its rank, and how far the line got. Opened from a run's Order page line
 * (`?store=&item=&day=&run=`) or typed. Only what the server returns is drawn: a step it does not send is named as missing,
 * never worked out here.
 *
 * Behind `DemandPlanning:03`.
 */
export default function WhyPage() {
  const { t } = useTranslation(NS)
  return (
    <ScreenGate can={canOpenDemandPlanning} ns={NS} title={t('why.title')} subtitle={t('why.subtitle')}>
      <Why />
    </ScreenGate>
  )
}

function Why() {
  const { t } = useTranslation(NS)
  const [params, setParams] = useSearchParams()
  const ask = whyQuery(params.toString())
  const asked = ask.store !== '' && ask.item !== ''
  const [typed, setTyped] = useState(ask)
  // The boxes follow the address when it changes (an Order page line, Back, Forward).
  const [typedFor, setTypedFor] = useState(params.toString())
  if (typedFor !== params.toString()) {
    setTypedFor(params.toString())
    setTyped(ask)
  }
  const answer = useQuery({
    queryKey: [...WHY_KEY, ask.store, ask.item, ask.day],
    queryFn: () => whyApi.why(ask.store, ask.item, ask.day),
    enabled: asked,
    retry: false,
  })
  const explain = (e: FormEvent) => {
    e.preventDefault()
    const next = { store: typed.store.trim(), item: typed.item.trim(), day: typed.day, run: '' }
    // Typed by hand: the run the line was opened from no longer holds.
    setParams(new URLSearchParams(whyHref(next).split('?')[1] ?? ''))
  }

  return (
    <div className="flex min-w-0 flex-col gap-3" data-dp-why="">
      <form className="flex flex-wrap items-end gap-3" onSubmit={explain}>
        <Field label={t('why.store')} className="w-32">
          <Input value={typed.store} onChange={(e) => setTyped({ ...typed, store: e.target.value })} data-dp-why-store="" />
        </Field>
        <Field label={t('why.item')} className="w-48">
          <Input value={typed.item} onChange={(e) => setTyped({ ...typed, item: e.target.value })} inputMode="numeric" data-dp-why-item="" />
        </Field>
        <Field label={t('why.day')} className="w-44">
          <Input type="date" value={typed.day} onChange={(e) => setTyped({ ...typed, day: e.target.value })} data-dp-why-day="" />
        </Field>
        <Button type="submit" className="mb-0.5" disabled={typed.store.trim() === '' || typed.item.trim() === ''} data-dp-why-explain="">
          {t('why.explain')}
        </Button>
      </form>
      {!asked && <p className="text-sm text-muted-foreground">{t('why.ask')}</p>}
      {asked && answer.isPending && <p className="text-sm text-muted-foreground">{t('why.loading')}</p>}
      {/* A 404 is the Masters switch off on this server: said plainly, never a red failure. */}
      {switchedOff(answer.error) ? (
        <p className="text-sm text-muted-foreground" data-dp-why-off="">
          {t('why.off')}
        </p>
      ) : (
        answer.isError && <ErrorBanner className="p-2.5" title={t('why.failedTitle')} message={apiErrorMessage(answer.error, t('why.failed'))} />
      )}
      {answer.data && <Answer view={answer.data} run={ask.run} />}
    </div>
  )
}

function Answer({ view, run }: { view: DpWhyView; run: string }) {
  const { t } = useTranslation(NS)
  const state = lineState(view, run)
  const line = view.lastLine
  const noLine = noLineReason(view)
  const unknown = t('why.place.unknown')
  // oms 1049 (spec 4791): the speed class, the average used and the shelf minimum — each null with its mode Off.
  const speedClass = speedClassOf(view)
  const averaged = line ? averageNote(line) : null
  const shelf = line ? shelfNote(line) : null
  return (
    <>
      <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm" data-dp-why-place="">
        <Fact label={t('why.place.category')}>{view.category ? <Ltr>{view.category}</Ltr> : unknown}</Fact>
        <Fact label={t('why.place.supplier')}>{view.supplier ? <Ltr>{view.supplier}</Ltr> : unknown}</Fact>
        <Fact label={t('why.place.cluster')}>{view.cluster !== null ? <Ltr>{String(view.cluster)}</Ltr> : unknown}</Fact>
        <Fact label={t('why.place.warehouses')}>{view.warehouses.length ? <Ltr>{view.warehouses.join(', ')}</Ltr> : unknown}</Fact>
        {speedClass && (
          <Fact label={t('why.place.speedClass')}>
            <SpeedClassName code={speedClass} />
          </Fact>
        )}
      </dl>
      <p className="text-sm" data-dp-why-line={state}>
        {t(`why.line.${state}`, { order: fsi(line?.orderNumber ?? ''), day: fsi(dayOf(line?.day ?? '')) })}
      </p>
      {noLine && (
        <p className="text-sm font-medium" data-dp-why-no-line={noLine}>
          {t(`why.noLine.${noLine}`)}
        </p>
      )}
      <div className="flex flex-wrap items-start gap-3">
        {line && (
          <section className="min-w-0 flex-[1_1_22rem] rounded-lg border border-border bg-card p-3" data-dp-why-steps="">
            <h3 className="mb-2 text-sm font-semibold">{t('why.steps.title')}</h3>
            <table className="w-full text-sm">
              <tbody>
                {calculationSteps(line).map((s) => (
                  <StepRow key={s.key} step={s} sold={s.key === 'averageSale' && line.days > 0 ? { sold: line.soldQty, days: line.days } : null}>
                    {s.key === 'averageSale' && averaged && (
                      <div className="text-xs text-muted-foreground" data-dp-why-average={averaged.used}>
                        {t(`why.forecast.used.${averaged.used}`, { average: fsi(num(averaged.average, 3)), days: fsi(String(averaged.days)) })}
                        {averaged.leftOut &&
                          ` ${t(`why.forecast.${averaged.leftOut}`, { days: fsi(String(averaged.daysLeftOut)), units: fsi(num(averaged.unitsLeftOut, 3)) })}`}
                        {averaged.other &&
                          ` ${t(`why.forecast.other.${averaged.other.used}`, { average: fsi(num(averaged.other.average, 3)), qty: fsi(num(averaged.other.qty, 3)) })}`}
                      </div>
                    )}
                    {s.key === 'quantity' && shelf && (
                      <div className="text-xs font-normal text-muted-foreground" data-dp-why-shelf={shelf.state}>
                        {t(`why.forecast.shelf.${shelf.state}`, {
                          minimum: fsi(num(shelf.shelfMinimum, 3)),
                          shelf: fsi(num(shelf.qtyShelfMinimum, 3)),
                          average: fsi(num(shelf.qtyAverage, 3)),
                        })}{' '}
                        {shelf.ruleId ? t('why.forecast.shelf.byRule') : t('why.forecast.shelf.onePack')}
                      </div>
                    )}
                  </StepRow>
                ))}
              </tbody>
            </table>
          </section>
        )}
        <section className="min-w-0 flex-[2_1_30rem] rounded-lg border border-border bg-card p-3" data-dp-why-settings="">
          <h3 className="mb-2 text-sm font-semibold">{t('why.settings.title')}</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-start text-xs text-muted-foreground">
                  {(['setting', 'value', 'setBy', 'rank', 'since', 'request'] as const).map((c) => (
                    <th key={c} className="pb-1 pe-3 text-start font-medium">
                      {t(`why.settings.col.${c}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {settingRows(view.settings).map((row) => (
                  <tr key={row.kind} className="border-t border-border align-top" data-dp-why-setting={row.kind}>
                    <td className="py-1 pe-3">{t(`why.kind.${row.kind}`, { defaultValue: row.kind })}</td>
                    <td className="py-1 pe-3 tabular-nums">
                      {row.value === null ? (
                        <span className="text-muted-foreground">{t('why.settings.none')}</span>
                      ) : (
                        <SettingValue kind={row.kind} value={row.value} />
                      )}
                    </td>
                    <td className="py-1 pe-3">{row.set ? <SetByCell set={row.set} /> : null}</td>
                    <td className="py-1 pe-3 tabular-nums">{row.set ? <Ltr>{String(row.set.rank)}</Ltr> : null}</td>
                    <td className="py-1 pe-3">{row.set ? <Since set={row.set} /> : null}</td>
                    <td className="py-1 pe-3">
                      {row.set && (row.set.requestId ? <RequestLink id={row.set.requestId} /> : t('itemLists.imported'))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">{t('why.settings.order')}</p>
        </section>
      </div>
      {line && (
        <section className="rounded-lg border border-border bg-card p-3" data-dp-why-progress="">
          <h3 className="mb-2 text-sm font-semibold">{t('why.progress.title')}</h3>
          <div className="flex flex-wrap gap-4">
            {progressStages(line).map((s) => (
              <StageCell key={s.stage} stage={s} />
            ))}
          </div>
        </section>
      )}
    </>
  )
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex gap-1.5">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium">{children}</dd>
    </div>
  )
}

function StepRow({ step, sold, children }: { step: Step; sold: { sold: number; days: number } | null; children?: ReactNode }) {
  const { t } = useTranslation(NS)
  const last = step.key === 'quantity'
  return (
    <tr className={`border-t border-border align-top ${last ? 'font-semibold' : ''}`} data-dp-why-step={step.key}>
      <td className="py-1 pe-3">
        {t(`why.step.${step.key}`)}
        {sold && (
          <div className="text-xs text-muted-foreground">{t('why.steps.sold', { sold: fsi(num(sold.sold, 3)), days: fsi(String(sold.days)) })}</div>
        )}
        {children}
        {step.gap === 'notCarried' && NOT_CARRIED[step.key] && (
          <div className="text-xs text-muted-foreground">{t('why.steps.field', { field: fsi(NOT_CARRIED[step.key]!) })}</div>
        )}
      </td>
      <td className="py-1 text-end tabular-nums">
        {step.value === null ? (
          <span className="text-xs font-normal text-muted-foreground">{t(`why.gap.${step.gap}`)}</span>
        ) : step.key === 'rounding' ? (
          <RoundingName value={step.value} />
        ) : (
          <Ltr>{num(step.value, 3)}</Ltr>
        )}
      </td>
    </tr>
  )
}

function RoundingName({ value }: { value: number }) {
  const { t } = useTranslation(NS)
  const name = ROUND_TYPES[value]
  return name ? <>{t(`why.rounding.${name}`)}</> : <Ltr>{String(value)}</Ltr>
}

function SettingValue({ kind, value }: { kind: string; value: number }) {
  return kind === 'Rounding' || kind === 'ZeroStockRounding' ? <RoundingName value={value} /> : <Ltr>{num(value, 3)}</Ltr>
}

function SetByCell({ set }: { set: SetBy }) {
  const { t } = useTranslation(NS)
  const store = t(`why.storeScope.${set.storeScope}`, { key: fsi(set.storeKey), defaultValue: set.storeScope })
  const item = t(`why.itemScope.${set.itemScope}`, { key: fsi(set.itemKey), defaultValue: set.itemScope })
  return (
    <div data-dp-why-rule={set.ruleId}>
      <div>
        <bdi>{store}</bdi> · <bdi>{item}</bdi>
      </div>
      {set.origin && <div className="text-xs text-muted-foreground">{t(`why.origin.${set.origin}`, { defaultValue: set.origin })}</div>}
      {set.reason && (
        <div className="text-xs text-muted-foreground">
          <bdi>{set.reason}</bdi>
        </div>
      )}
    </div>
  )
}

function Since({ set }: { set: SetBy }) {
  const { t } = useTranslation(NS)
  return (
    <div>
      {set.since === 'always' ? t('why.settings.always') : <Ltr>{set.since}</Ltr>}
      {set.until && <div className="text-xs text-muted-foreground">{t('why.settings.until', { day: fsi(set.until) })}</div>}
    </div>
  )
}

function StageCell({ stage }: { stage: Stage }) {
  const { t } = useTranslation(NS)
  switch (stage.stage) {
    case 'calculated':
      return (
        <div className="min-w-36" data-dp-why-stage="calculated">
          <StatusBadge sev="ok">{t('why.progress.calculated')}</StatusBadge>
          <div className="mt-1 text-sm font-medium">{t('why.progress.units', { qty: fsi(num(stage.qty, 3)) })}</div>
          <div className="text-xs text-muted-foreground">
            <Ltr>{formatPair(stage.day, stage.order)}</Ltr>
          </div>
        </div>
      )
    case 'notJudged':
      return (
        <div className="min-w-36" data-dp-why-stage="notJudged">
          <StatusBadge sev="mute">{t('why.progress.notJudged')}</StatusBadge>
        </div>
      )
    case 'outcome':
      return (
        <div className="min-w-36" data-dp-why-stage="outcome">
          <StatusBadge sev={stage.outcome === 'Sent' ? 'ok' : stage.outcome === 'NotSent' ? 'bad' : 'warn'}>
            {t(`outcome.${stage.outcome}`, { defaultValue: stage.outcome })}
          </StatusBadge>
          {stage.qty !== null && <div className="mt-1 text-sm font-medium">{t('why.progress.units', { qty: fsi(num(stage.qty, 3)) })}</div>}
          {stage.reason && <div className="text-xs text-muted-foreground">{t(`reason.${stage.reason}`, { defaultValue: t('reason.other') })}</div>}
          {stage.sapDocument && <div className="text-xs text-muted-foreground">{t('why.progress.document', { document: fsi(stage.sapDocument) })}</div>}
        </div>
      )
    case 'delivery':
      return (
        <div className="min-w-36" data-dp-why-stage="delivery">
          <StatusBadge sev={stage.state === 'Received' ? 'ok' : stage.state === 'NotDelivered' || stage.state === 'IssuedShort' ? 'warn' : 'go'}>
            {t(`delivery.state.${stage.state}`, { defaultValue: stage.state })}
          </StatusBadge>
          <div className="mt-1 text-xs text-muted-foreground">{t('why.progress.delivery')}</div>
          <div className="text-sm">{t('why.progress.issued', { qty: fsi(num(stage.issued, 3)) })}</div>
          <div className="text-sm">{t('why.progress.received', { qty: fsi(num(stage.received, 3)) })}</div>
        </div>
      )
    case 'owed':
      return (
        <div className="min-w-36" data-dp-why-stage="owed" data-dp-why-expected={stage.status}>
          <StatusBadge sev={stage.status === 'Expected' ? 'go' : 'warn'}>{t(`why.expected.${stage.status}`, { defaultValue: stage.status })}</StatusBadge>
          <div className="mt-1 text-sm font-medium">{t('why.progress.owed', { qty: fsi(num(stage.qty, 3)) })}</div>
          {stage.on && <div className="text-xs text-muted-foreground">{t('why.progress.expectedOn', { day: fsi(stage.on) })}</div>}
        </div>
      )
  }
}
