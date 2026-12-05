import { Link } from 'react-router'
import type { CcLang } from '@/core/models/command-center'
import type { CcCategoryPriceIndex, CcPriceIndexLine } from '@/core/models/command-center-price-index'
import Ltr from '@/core/ui/Ltr'
import { fsi } from '@/core/util/bidi'
import { count, percent } from './format'
import type { CcT } from './lang'
import { indexText, inLang, lineState, priceRoomIndexHref, priceTone, weekChangeText } from './price-index-view'

/**
 * The category profile's price section (oms 1046, BackOffice spec 4773, ticket 4774): one row per competitor with the
 * shelf and paid index of the day and of the 7 days ending on it, the paid index's change against last week, the products in the index
 * and the coverage. Above 100 the competitor is dearer, and the row says so in words beside the figure.
 *
 * - **Not available** (no night yet, or the price room's data could not be read): the server's sentence, no table.
 * - **Under the coverage limit**, or no product matched: the competitor and the server's sentence, no index.
 * - **The price command center's link** only for a reader who holds its grant (`canOpenPriceRoom`, decision P7).
 *
 * The figures are one price for the kingdom: the same section for the chain, a region and a pharmacy. Free text is
 * `<bdi>`, every figure and code `Ltr` (`.claude/rules/bidi.md`).
 */
export default function PriceIndexSection({ priceIndex, lang, t }: { priceIndex: CcCategoryPriceIndex; lang: CcLang; t: CcT }) {
  return (
    <section
      className="flex min-w-0 flex-col gap-3 rounded-lg border border-border/60 bg-card p-4 lg:col-span-2"
      data-cc-profile-section="price-index"
      data-cc-state={priceIndex.available ? 'ok' : 'not-available'}
      data-cc-price-index=""
    >
      <h3 className="text-sm font-semibold tracking-tight">{t('categoryProfile.section.price-index')}</h3>
      {!priceIndex.available ? (
        <p className="text-sm" data-cc-price-message>
          <bdi>{inLang(priceIndex.message, lang) || t('priceIndex.notAvailable')}</bdi>
        </p>
      ) : (
        <>
          <p className="text-xs text-muted-foreground">
            {t('priceIndex.dataAsOf', { date: fsi(priceIndex.dataAsOf) })} <bdi data-cc-price-basis>{inLang(priceIndex.basis, lang)}</bdi>
          </p>
          <PriceTable lines={priceIndex.competitors} lang={lang} t={t} />
          {priceIndex.coverageLimit !== null && (
            <p className="text-xs text-muted-foreground">{t('priceIndex.coverageLimit', { limit: fsi(percent(priceIndex.coverageLimit, t)) })}</p>
          )}
        </>
      )}
      {priceIndex.canOpenPriceRoom && (
        <Link to={priceRoomIndexHref()} className="self-start text-sm font-medium text-primary underline-offset-2 hover:underline" data-cc-price-room>
          {t('priceIndex.openPriceRoom')}
        </Link>
      )}
    </section>
  )
}

const FIGURE = 'px-2 py-1.5 align-top text-end tabular-nums'

function PriceTable({ lines, lang, t }: { lines: readonly CcPriceIndexLine[]; lang: CcLang; t: CcT }) {
  if (lines.length === 0) return <p className="text-sm text-muted-foreground">{t('priceIndex.noCompetitor')}</p>
  const head = ['competitor', 'shelf', 'paid', 'shelfWeek', 'paidWeek', 'change', 'items', 'coverage'] as const
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border/60 text-xs text-muted-foreground">
            {head.map((key) => (
              <th key={key} scope="col" className={`px-2 py-1.5 font-medium ${key === 'competitor' ? 'text-start' : 'text-end'}`}>
                {t(`priceIndex.column.${key}`)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {lines.map((line) => (
            <tr key={line.competitor} className="border-b border-border/40 align-top last:border-b-0" data-cc-price-competitor={line.competitor}>
              <th scope="row" className="px-2 py-1.5 text-start font-medium">
                <Ltr>{line.competitor}</Ltr>
              </th>
              {lineState(line) === 'shown' ? (
                <>
                  <td className={FIGURE}>
                    <Ltr>{indexText(line.shelf)}</Ltr>
                  </td>
                  <td className={FIGURE}>
                    <IndexWithWords share={line.paid} t={t} />
                  </td>
                  <td className={FIGURE}>
                    <Ltr>{indexText(line.shelfWeek)}</Ltr>
                  </td>
                  <td className={FIGURE}>
                    <Ltr>{indexText(line.paidWeek)}</Ltr>
                  </td>
                  <WeekChange line={line} t={t} />
                  <td className={FIGURE}>
                    <Ltr>{count(line.items)}</Ltr>
                  </td>
                  <Coverage line={line} lang={lang} t={t} />
                </>
              ) : (
                <td colSpan={head.length - 1} className="px-2 py-1.5 text-start text-muted-foreground" data-cc-price-sentence={lineState(line)}>
                  <bdi>{inLang(line.message, lang) || t(`priceIndex.state.${lineState(line)}`)}</bdi>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** An index with the words that read it: above 100 the competitor is dearer, below it cheaper. */
export function IndexWithWords({ share, t }: { share: number | null; t: CcT }) {
  const tone = priceTone(share)
  return (
    <span className="flex flex-col items-end">
      <Ltr>{indexText(share)}</Ltr>
      {tone && (
        <span className="text-xs text-muted-foreground" data-cc-price-tone={tone}>
          {t(`priceIndex.tone.${tone}`)}
        </span>
      )}
    </span>
  )
}

/**
 * The coverage of a shown line, or "not known" when the server could not read it (BO spec 4773: the night read the prices
 * before the day's sales were ready) — never an empty cell. The server's sentence saying why is the label's tooltip.
 */
export function Coverage({ line, lang, t }: { line: Pick<CcPriceIndexLine, 'coverage' | 'message'>; lang: CcLang; t: CcT }) {
  if (line.coverage !== null && line.coverage !== undefined) {
    return (
      <td className={FIGURE}>
        <Ltr>{percent(line.coverage, t)}</Ltr>
      </td>
    )
  }
  const why = inLang(line.message, lang)
  return (
    <td className={FIGURE}>
      <span className="text-muted-foreground" data-cc-price-coverage="not-known" title={why ? fsi(why) : undefined}>
        {t('priceIndex.coverageNotKnown')}
      </span>
    </td>
  )
}

/** The change against last week, or "not known" when either week is unknown — never 0. */
export function WeekChange({ line, t }: { line: Pick<CcPriceIndexLine, 'paidWeek' | 'paidLastWeek'>; t: CcT }) {
  const text = weekChangeText(line, t)
  return (
    <td className={FIGURE} data-cc-price-change="">
      {text ? <Ltr>{text}</Ltr> : t('priceIndex.notKnown')}
    </td>
  )
}
