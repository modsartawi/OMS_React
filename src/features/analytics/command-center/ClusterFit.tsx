import { Link } from 'react-router'
import type {
  CcAvailabilityFigure,
  CcCategoryAvailability,
  CcCategoryClusterFit,
  CcClusterFitBlock,
  CcClusterFitCounts,
  CcClusterFitLine,
  CcLang,
  CcRangeState,
  CcStockAsOf,
} from '@/core/models/command-center'
import type { AnalyticsLabel } from '@/core/models/analytics'
import { CC_AVAILABILITY_CAUSES } from '@/core/models/command-center'
import { saysIn } from '@/core/rules/sentence'
import Ltr from '@/core/ui/Ltr'
import { formatPair, fsi } from '@/core/util/bidi'
import { formatFigure } from '@/core/util/number-format'
import { percent, sar } from './format'
import ClusterAlertsOnProfile from './ClusterAlertsOnProfile'
import type { CcT } from './lang'

/**
 * Cluster fit and availability on the command center pages (oms 1016, BackOffice spec 4672, ticket 4680): the scorecard's
 * information block, the category profile's cluster and availability sections, and the pieces they share — the state
 * line ("not available this morning" with the server's sentence and its last good day), the data-as-of day, the counts,
 * one line, the pharma rows' "walk-in sales only" mark (the server's sentence), the stock's own day when it is older than
 * the night, and the places with too few days listed apart.
 *
 * 🚩 Information only: cluster fit has NO colour (the server sends `colour: ""` and `inFlag: false`) — every block here
 * uses neutral styling whatever the server sends, and never touches the scorecard's flag. The page computes nothing: it
 * formats the server's raw numbers (SAR rounded to the riyal, shares as a percent) and lays them out.
 *
 * Every block is drawn only while the server holds a cluster-fit night: a `null` block, or a state of `none`, draws
 * nothing, so the pages render as before.
 */

/** Whether a block from the server is drawn at all. */
const shown = (status: CcRangeState | undefined): boolean => !!status && status.state !== 'none'

const box = 'flex min-w-0 flex-col gap-3 rounded-lg border border-border/60 bg-card p-4'

/** A section's day: the figures' own data-as-of day. */
function AsOf({ status, t }: { status: CcRangeState; t: CcT }) {
  if (!status.dataAsOf) return null
  return (
    <span className="text-xs text-muted-foreground" data-cc-as-of>
      {t('cluster.dataAsOf', { date: fsi(status.dataAsOf) })}
    </span>
  )
}

/** A block's title row: its title and its data-as-of day. */
function Head({ title, status, t }: { title: string; status: CcRangeState; t: CcT }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-2">
      <h3 className="text-sm font-semibold tracking-tight">{title}</h3>
      <AsOf status={status} t={t} />
    </div>
  )
}

/**
 * "Not available this morning": the server's sentence (it names its last good day) — or, for a reader restricted to their
 * stores, why the chain-wide figures are withheld — and no figure. The last good day is said on its own line only when
 * the sentence does not already say it.
 */
export function RangeNotAvailable({ status, lang, t }: { status: CcRangeState; lang: CcLang; t: CcT }) {
  const sentence = saysIn(status.message, lang)
  return (
    <div className="flex flex-col gap-1 text-sm" data-cc-range-not-available>
      <p>{sentence ? <bdi>{sentence}</bdi> : t('cluster.notAvailable')}</p>
      {status.lastGood && !sentence.includes(status.lastGood) && (
        <p className="text-xs text-muted-foreground" data-cc-last-good>
          {t('cluster.lastGood', { date: fsi(status.lastGood) })}
        </p>
      )}
    </div>
  )
}

/** The pharma rows' mark: the server's "walk-in sales only" sentence in the page language; nothing on other rows. */
export function WalkInOnly({ label, lang }: { label: AnalyticsLabel | null | undefined; lang: CcLang }) {
  const text = saysIn(label, lang)
  if (!text) return null
  return (
    <bdi className="rounded border border-border px-1.5 text-xs text-muted-foreground" data-cc-walk-in-only>
      {text}
    </bdi>
  )
}

/** The stock beside the figures is older than the night: the server's sentence naming the stock's own day. */
function StockOld({ stock, lang }: { stock: CcStockAsOf | null | undefined; lang: CcLang }) {
  if (!stock || stock.current) return null
  const text = saysIn(stock.message, lang)
  if (!text) return null
  return (
    <p className="text-xs text-muted-foreground" data-cc-stock-old>
      <bdi>{text}</bdi>
    </p>
  )
}

const COUNT_KEYS = ['fit', 'under', 'over', 'tooFewDays'] as const

/** The counts: fit, below the cluster, above it, too few days apart, and the worth of moving up. */
function Counts({ counts, t }: { counts: CcClusterFitCounts; t: CcT }) {
  return (
    <dl className="grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-5" data-cc-counts>
      {COUNT_KEYS.map((key) => (
        <div key={key} className="flex flex-col" data-cc-count={key}>
          <dt className="text-xs text-muted-foreground">{t(`cluster.count.${key}`)}</dt>
          <dd className="font-medium tabular-nums"><Ltr>{formatFigure(counts[key])}</Ltr></dd>
        </div>
      ))}
      <div className="flex flex-col" data-cc-count="moveUpWorth">
        <dt className="text-xs text-muted-foreground">{t('cluster.count.moveUpWorth')}</dt>
        <dd className="font-medium tabular-nums"><Ltr>{sar(counts.moveUpWorthSar, t)}</Ltr></dd>
      </div>
    </dl>
  )
}

/** One place: the money first, then the category (and, across pharmacies, the pharmacy), its cluster and the server's mark. */
function Line({ line, lang, t, storeHref }: { line: CcClusterFitLine; lang: CcLang; t: CcT; storeHref?: (storeCode: string) => string }) {
  return (
    <li className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 px-3 py-1.5" data-cc-line={line.findingId}>
      <span className="font-semibold tabular-nums"><Ltr>{sar(line.moveWorthSar, t)}</Ltr></span>
      {storeHref && (
        <Link to={storeHref(line.store)} className="font-medium text-primary underline-offset-2 hover:underline" data-cc-target="store">
          <Ltr>{formatPair(line.store, line.storeName)}</Ltr>
        </Link>
      )}
      <Ltr>{formatPair(line.category, line.categoryName)}</Ltr>
      <span className="text-xs text-muted-foreground">{t('cluster.cluster', { cluster: fsi(String(line.cluster)) })}</span>
      <bdi className="text-xs" data-cc-mark={line.mark}>{saysIn(line.markLabel, lang)}</bdi>
      <WalkInOnly label={line.walkInOnly} lang={lang} />
    </li>
  )
}

function Lines({ lines, max, lang, t, storeHref }: { lines: CcClusterFitLine[]; max: number; lang: CcLang; t: CcT; storeHref?: (storeCode: string) => string }) {
  if (lines.length === 0) return null
  return (
    <ol className="flex flex-col divide-y divide-border/50 rounded-lg border border-border/60 text-sm" data-cc-lines>
      {lines.slice(0, max).map((line) => (
        <Line key={line.findingId} line={line} lang={lang} t={t} storeHref={storeHref} />
      ))}
    </ol>
  )
}

/** Spec 4672 story 8: the places that sold the category on too few days to be judged, listed apart and not ranked. */
function TooFewDays({ lines, t, storeHref }: { lines: CcClusterFitLine[]; t: CcT; storeHref: (storeCode: string) => string }) {
  if (lines.length === 0) return null
  return (
    <div className="flex flex-col gap-1" data-cc-too-few-days>
      <h4 className="text-xs font-semibold text-muted-foreground">{t('cluster.tooFewDaysTitle')}</h4>
      <ul className="flex flex-col gap-1 text-sm">
        {lines.map((line) => (
          <li key={`${line.store}|${line.category}`} className="flex flex-wrap items-baseline gap-x-2" data-cc-too-few-days-place={`${line.store}|${line.category}`}>
            <Link to={storeHref(line.store)} className="font-medium text-primary underline-offset-2 hover:underline" data-cc-target="store">
              <Ltr>{formatPair(line.store, line.storeName)}</Ltr>
            </Link>
            <Ltr>{formatPair(line.category, line.categoryName)}</Ltr>
            <span className="tabular-nums"><Ltr>{sar(line.salesSar, t)}</Ltr></span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** The server's information note (no colour, no flag, walk-in only) and the page's money footnote. */
function Notes({ note, lang, t }: { note: CcClusterFitBlock['note']; lang: CcLang; t: CcT }) {
  return (
    <div className="flex flex-col gap-1 text-xs text-muted-foreground">
      <p><bdi>{saysIn(note, lang)}</bdi></p>
      <p>{t('cluster.inclVat')}</p>
    </div>
  )
}

/**
 * The scorecard's cluster-fit block, under the six measures: the counts of the pharmacy's categories, its pharma
 * categories apart (walk-in sales only), and its 20 largest lines, money first. Neutral: no tone, no flag.
 */
export function ScorecardClusterFit({ block, lang, t }: { block: CcClusterFitBlock | null | undefined; lang: CcLang; t: CcT }) {
  if (!block || !shown(block.status)) return null
  return (
    <section className={box} data-cc-cluster-fit="scorecard" data-cc-range-state={block.status.state}>
      <Head title={t('cluster.title')} status={block.status} t={t} />
      {block.status.state === 'not-available' ? (
        <RangeNotAvailable status={block.status} lang={lang} t={t} />
      ) : (
        <>
          {block.counts && <Counts counts={block.counts} t={t} />}
          {block.pharma && (
            <p className="text-xs text-muted-foreground" data-cc-pharma>
              {t('cluster.pharma', {
                fit: fsi(formatFigure(block.pharma.fit)),
                under: fsi(formatFigure(block.pharma.under)),
                over: fsi(formatFigure(block.pharma.over)),
              })}
            </p>
          )}
          <Lines lines={block.lines} max={20} lang={lang} t={t} />
          <StockOld stock={block.stock} lang={lang} />
          <Notes note={block.note} lang={lang} t={t} />
        </>
      )}
    </section>
  )
}

/** A broken step is listed once per category and step, however many times the server's list holds it. */
const stepKey = (step: CcCategoryClusterFit['brokenSteps'][number]): string => `${step.category}|${step.stepFrom}|${step.stepTo}`

/**
 * The category profile's cluster section: the top-level category's counts (withheld from a reader restricted to their
 * stores), its matrix categories with their counts, the broken steps of their ladders (once per category and step), and
 * the 50 largest lines, each pharmacy a link to its store profile.
 */
export function CategoryClusterFit({
  fit,
  lang,
  t,
  storeHref,
}: {
  fit: CcCategoryClusterFit | null | undefined
  lang: CcLang
  t: CcT
  storeHref: (storeCode: string) => string
}) {
  if (!fit || !shown(fit.status)) return null
  const steps = [...new Map(fit.brokenSteps.map((step) => [stepKey(step), step])).values()]
  return (
    <section className={box} data-cc-cluster-fit="category-cluster" data-cc-range-state={fit.status.state}>
      <Head title={t('cluster.title')} status={fit.status} t={t} />
      {fit.status.state === 'not-available' ? (
        <RangeNotAvailable status={fit.status} lang={lang} t={t} />
      ) : (
        <>
          {fit.counts && <Counts counts={fit.counts} t={t} />}
          {fit.categories.length > 0 && (
            <ul className="flex flex-col gap-1 text-sm" data-cc-categories>
              {fit.categories.map((category) => (
                <li key={category.category} className="flex flex-wrap items-baseline gap-x-2" data-cc-category={category.category}>
                  <Ltr>{formatPair(category.category, category.categoryName)}</Ltr>
                  <span className="text-xs text-muted-foreground">
                    {t('cluster.categoryCounts', {
                      fit: fsi(formatFigure(category.counts.fit)),
                      under: fsi(formatFigure(category.counts.under)),
                      over: fsi(formatFigure(category.counts.over)),
                    })}
                  </span>
                  <WalkInOnly label={category.walkInOnly} lang={lang} />
                </li>
              ))}
            </ul>
          )}
          {steps.length > 0 && (
            <div className="flex flex-col gap-1">
              <h4 className="text-xs font-semibold text-muted-foreground">{t('cluster.brokenSteps')}</h4>
              <ul className="flex flex-col gap-1 text-sm" data-cc-broken-steps>
                {steps.map((step) => (
                  <li key={stepKey(step)} className="flex flex-wrap items-baseline gap-x-2" data-cc-broken-step={stepKey(step)}>
                    <Ltr>{formatPair(step.category, step.categoryName)}</Ltr>
                    <span>
                      {t('cluster.step', {
                        from: fsi(String(step.stepFrom)),
                        to: fsi(String(step.stepTo)),
                        lower: fsi(sar(step.lowerMedianSar, t)),
                        upper: fsi(sar(step.upperMedianSar, t)),
                      })}
                    </span>
                    <WalkInOnly label={step.walkInOnly} lang={lang} />
                  </li>
                ))}
              </ul>
            </div>
          )}
          <Lines lines={fit.lines} max={50} lang={lang} t={t} storeHref={storeHref} />
          <TooFewDays lines={fit.tooFewDays ?? []} t={t} storeHref={storeHref} />
          <StockOld stock={fit.stock} lang={lang} />
          <ClusterAlertsOnProfile summary={fit.alerts} lang={lang} t={t} />
          <Notes note={fit.note} lang={lang} t={t} />
        </>
      )}
    </section>
  )
}

const FIGURES = ['category', 'chain', 'region'] as const

/** One availability figure: the share of ranged lines available, its counts, and the five causes of the rest. */
function AvailabilityFigure({ which, figure, t }: { which: (typeof FIGURES)[number]; figure: CcAvailabilityFigure; t: CcT }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-md border border-border/50 p-3" data-cc-availability-figure={which}>
      <span className="text-xs text-muted-foreground">{t(`availability.subject.${which}`)}</span>
      <span className="text-lg font-semibold tabular-nums"><Ltr>{percent(figure.share, t)}</Ltr></span>
      <span className="text-xs text-muted-foreground">
        {t('availability.lines', { available: fsi(formatFigure(figure.available)), lines: fsi(formatFigure(figure.lines)) })}
      </span>
      <dl className="mt-1 grid grid-cols-[1fr_auto] gap-x-3 gap-y-0.5 text-xs">
        {CC_AVAILABILITY_CAUSES.map((cause) => (
          <div key={cause} className="contents" data-cc-cause={cause}>
            <dt>{t(`availability.cause.${cause}`)}</dt>
            <dd className="text-end tabular-nums"><Ltr>{formatFigure(figure[cause])}</Ltr></dd>
          </div>
        ))}
        {figure.otherCause > 0 && (
          <div className="contents" data-cc-cause="other">
            <dt>{t('availability.cause.other')}</dt>
            <dd className="text-end tabular-nums"><Ltr>{formatFigure(figure.otherCause)}</Ltr></dd>
          </div>
        )}
      </dl>
    </div>
  )
}

/**
 * The category profile's availability section, in place of phase 1's "not available yet": the share of ranged lines
 * available with the five causes, for the category, the chain and (narrowed to one) the region. A reader restricted to
 * their stores gets the server's sentence instead of the chain-wide figures.
 */
export function CategoryAvailability({ availability, lang, t }: { availability: CcCategoryAvailability | null | undefined; lang: CcLang; t: CcT }) {
  if (!availability || !shown(availability.status)) return null
  return (
    <section className={box} data-cc-cluster-fit="availability" data-cc-range-state={availability.status.state}>
      <Head title={t('availability.title')} status={availability.status} t={t} />
      {availability.status.state === 'not-available' ? (
        <RangeNotAvailable status={availability.status} lang={lang} t={t} />
      ) : (
        <div className="grid gap-2 sm:grid-cols-3">
          {FIGURES.map((which) => {
            const figure = availability[which]
            return figure ? <AvailabilityFigure key={which} which={which} figure={figure} t={t} /> : null
          })}
        </div>
      )}
    </section>
  )
}

/** Whether the category profile's availability section replaces phase 1's "not available yet" line. */
export const availabilityShown = (availability: CcCategoryAvailability | null | undefined): boolean => !!availability && shown(availability.status)
