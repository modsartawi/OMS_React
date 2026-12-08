import type { ReactNode } from 'react'
import type { CcLang } from '@/core/models/command-center'
import type { PromotionBuyerPart, PromotionBuyers, PromotionCameBack, ShopperGroup } from '@/core/models/shoppers'
import { countShown, definitionIn, groupNameIn, percentText, sarText, shopperT, windowText, type ShopperT } from '@/core/shoppers/figures'
import { FigureText, GroupTable, groupRow, ShopperCountText } from '@/core/shoppers/ShopperTables'
import Ltr from '@/core/ui/Ltr'
import { fsi } from '@/core/util/bidi'
import { formatFigure } from '@/core/util/number-format'
import type { PpT } from './lang'

/**
 * The promotion's Buyers section (oms 1058; BackOffice spec 4952, tickets 4956 "who a promotion brought in" and 4957 "came
 * back at the regular price"), under the people's verdict: the member buyers and, apart, the invoices with no loyalty
 * number; the four classes as counts and shares; sales and discount by frequency group and by promotion group, each ending
 * in the server's buyers total; and per item, who came back at the regular price, or in words why no count is given.
 *
 * Absent when the read carries no `buyers` (the server's `Analytics:Shoppers` off). Every count is drawn as the server lets
 * it be shown (`@/core/shoppers`: "Fewer than 20" in words, a withheld count as nothing); group and class names and the
 * definitions are the server's, in the page language. The one figure worked out here is a class's share of the buyers,
 * and only from two counts both shown. No colour carries meaning: ink and muted text, every state a sentence.
 */
export default function PromotionBuyersSection({ buyers, lang, t }: { buyers: PromotionBuyers | null | undefined; lang: CcLang; t: PpT }) {
  if (!buyers) return null
  const st = shopperT(lang)
  const whole = buyers.state === 'read' ? buyers.whole : null
  const caution = definitionIn(buyers.definitions, 'not_needed', lang) || t('buyers.caution')
  return (
    <section className="flex min-w-0 flex-col gap-3 rounded-lg border border-border/60 bg-card p-4" data-pp-buyers={buyers.state}>
      <div className="flex flex-col gap-1">
        <h2 className="text-base font-semibold">{t('buyers.title')}</h2>
        <p className="text-xs text-muted-foreground">{t('buyers.subtitle')}</p>
      </div>
      {!whole ? (
        <p className="text-sm text-muted-foreground" data-pp-buyers-state={buyers.state}>
          {t(`buyers.state.${buyers.state}`, { defaultValue: t('buyers.state.unavailable') })}
        </p>
      ) : (
        <>
          <p className="text-sm font-medium" data-pp-buyers-caution="">
            <bdi>{caution}</bdi>
          </p>
          {buyers.firstDay && buyers.lastDay && (
            <p className="text-xs text-muted-foreground">{windowText({ windowFrom: buyers.firstDay, windowTo: buyers.lastDay, asOf: buyers.asOf }, st)}</p>
          )}
          {buyers.historyShort && (
            <p className="text-xs text-muted-foreground" data-pp-buyers-history-short="">
              <bdi>{definitionIn(buyers.definitions, 'history_short', lang) || t('buyers.historyShort')}</bdi>
            </p>
          )}
          <Block title={t('buyers.whole.title')}>
            <Whole part={whole} t={t} st={st} />
          </Block>
          <Block title={t('buyers.classes.title')}>
            <Classes classes={whole.byClass} buyers={whole.buyers} lang={lang} t={t} st={st} />
          </Block>
          <Block title={st('section.frequency')} name="frequency">
            <GroupTable rows={whole.byFrequencyGroup.map((g) => groupRow(g, lang))} total={whole.buyers} labelHeader={st('column.group')} t={st} />
          </Block>
          <Block title={st('section.promotion')} name="promotion">
            <GroupTable rows={whole.byPromotionGroup.map((g) => groupRow(g, lang))} total={whole.buyers} labelHeader={st('column.group')} t={st} />
          </Block>
          {buyers.items.length > 0 && (
            <Block title={t('buyers.items.title')}>
              <Items items={buyers.items} lang={lang} t={t} st={st} />
            </Block>
          )}
          {buyers.definitions.length > 0 && (
            <details>
              <summary className="cursor-pointer text-sm text-muted-foreground">{t('buyers.definitions')}</summary>
              <ul className="flex list-disc flex-col gap-1 ps-5 pt-2 text-xs text-muted-foreground">
                {buyers.definitions.map((d) => (
                  <li key={d.term} data-pp-buyers-term={d.term}>
                    <bdi>{definitionIn([d], d.term, lang)}</bdi>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </>
      )}
    </section>
  )
}

function Block({ title, name, children }: { title: string; name?: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1" data-pp-buyers-groups={name}>
      <h3 className="text-sm font-semibold">{title}</h3>
      {children}
    </div>
  )
}

const th = 'px-2 py-1.5 font-medium'
const td = 'px-2 py-1.5 align-top'
const num = 'text-end tabular-nums'

function Head({ cells }: { cells: { key: string; label: string; end?: boolean }[] }) {
  return (
    <thead>
      <tr className="border-b border-border/60 text-xs text-muted-foreground">
        {cells.map((c) => (
          <th key={c.key} scope="col" className={`${th} ${c.end ? num : 'text-start'}`}>
            {c.label}
          </th>
        ))}
      </tr>
    </thead>
  )
}

/** The member buyers, then the invoices with no loyalty number counted apart, with their money. */
function Whole({ part, t, st }: { part: PromotionBuyerPart; t: PpT; st: ShopperT }) {
  const w = part.withoutNumber
  const rows: { key: string; label: string; count: ReactNode; sales: number | null; discount: number | null }[] = [
    { key: 'members', label: t('buyers.whole.members'), count: <ShopperCountText figure={part.buyers} t={st} />, sales: part.buyers.sales, discount: part.buyers.discount },
    {
      key: 'without-number',
      label: t('buyers.whole.withoutNumber'),
      count: <ShopperCountText figure={{ members: w.invoices, fewerThan: w.fewerThan, withheld: w.withheld }} t={st} />,
      sales: w.sales,
      discount: w.discount,
    },
  ]
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <Head
          cells={[
            { key: 'label', label: '' },
            { key: 'count', label: t('buyers.whole.count'), end: true },
            { key: 'sales', label: t('buyers.whole.sales'), end: true },
            { key: 'discount', label: t('buyers.whole.discount'), end: true },
          ]}
        />
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="border-b border-border/40 last:border-b-0" data-pp-buyers-whole={r.key}>
              <td className={`${td} text-start`}>{r.label}</td>
              <td className={`${td} ${num}`}>{r.count}</td>
              <td className={`${td} ${num}`}>
                <FigureText text={sarText(r.sales, st)} />
              </td>
              <td className={`${td} ${num}`}>
                <FigureText text={sarText(r.discount, st)} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** A class's share of the member buyers, only when both counts are shown: a hidden count is never worked back. */
export function classShare(cls: ShopperGroup, buyers: PromotionBuyerPart['buyers']): number | null {
  const c = countShown(cls)
  const b = countShown(buyers)
  return c.kind === 'count' && b.kind === 'count' && b.value > 0 ? c.value / b.value : null
}

function Classes({ classes, buyers, lang, t, st }: { classes: ShopperGroup[]; buyers: PromotionBuyerPart['buyers']; lang: CcLang; t: PpT; st: ShopperT }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <Head
          cells={[
            { key: 'class', label: t('buyers.classes.class') },
            { key: 'members', label: t('buyers.classes.members'), end: true },
            { key: 'share', label: t('buyers.classes.share'), end: true },
            { key: 'sales', label: st('column.sales'), end: true },
            { key: 'discount', label: st('column.discount'), end: true },
            { key: 'depth', label: st('column.depth'), end: true },
          ]}
        />
        <tbody>
          {classes.map((c) => (
            <tr key={c.group} className="border-b border-border/40 last:border-b-0" data-pp-buyers-class={c.group}>
              <td className={`${td} text-start`}>
                <bdi>{groupNameIn(c, lang)}</bdi>
              </td>
              <td className={`${td} ${num}`}>
                <ShopperCountText figure={c} t={st} />
              </td>
              <td className={`${td} ${num}`}>
                <FigureText text={percentText(classShare(c, buyers), st)} />
              </td>
              <td className={`${td} ${num}`}>
                <FigureText text={sarText(c.sales, st)} />
              </td>
              <td className={`${td} ${num}`}>
                <FigureText text={sarText(c.discount, st)} />
              </td>
              <td className={`${td} ${num}`}>
                <FigureText text={percentText(c.depth, st)} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Items({ items, lang, t, st }: { items: PromotionBuyerPart[]; lang: CcLang; t: PpT; st: ShopperT }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <Head
          cells={[
            { key: 'item', label: t('buyers.items.item') },
            { key: 'buyers', label: t('buyers.items.buyers'), end: true },
            { key: 'cameBack', label: t('buyers.items.cameBack') },
          ]}
        />
        <tbody>
          {items.map((item) => (
            <tr key={item.item} className="border-b border-border/40 last:border-b-0" data-pp-buyers-item={item.item}>
              <td className={`${td} text-start`}>
                <Ltr>{item.item}</Ltr>
              </td>
              <td className={`${td} ${num}`}>
                <ShopperCountText figure={item.buyers} t={st} />
              </td>
              <CameBack cameBack={item.cameBack} lang={lang} t={t} st={st} />
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** An item's came-back cell: the measured counts, or the state in words - never a zero for a count that was not given. */
function CameBack({ cameBack, lang, t, st }: { cameBack: PromotionCameBack | null | undefined; lang: CcLang; t: PpT; st: ShopperT }) {
  // No came-back part on the wire is not a claim about the night: say only that it is not available.
  const state = cameBack?.state ?? 'unavailable'
  // A window the server could not read comes as 0 days: the sentences then name no number, so no zero is made up.
  const counted = (cameBack?.days ?? 0) > 0
  const days = fsi(formatFigure(cameBack?.days ?? 0))
  const words = (text: string) => <span className="text-muted-foreground">{text}</span>
  let body: ReactNode
  if (state === 'measured' && cameBack?.buyers) {
    const share = percentText(cameBack.buyers.share, st)
    body = (
      <div className="flex flex-col gap-1">
        <span className="flex flex-wrap items-baseline gap-x-2">
          <ShopperCountText figure={cameBack.buyers} t={st} />
          {share && <FigureText text={t('buyers.items.share', { share })} />}
        </span>
        {cameBack.byClass.length > 0 && (
          <ul className="flex flex-col gap-0.5 text-xs">
            {cameBack.byClass.map((c) => (
              <li key={c.group} className="flex flex-wrap items-baseline gap-x-2" data-pp-came-back-class={c.group}>
                <bdi>{groupNameIn(c, lang)}</bdi>
                <ShopperCountText figure={c} t={st} />
                {c.share != null && <FigureText text={t('buyers.items.classShare', { share: percentText(c.share, st) })} />}
              </li>
            ))}
          </ul>
        )}
        {counted && cameBack.windowFrom && cameBack.windowTo && (
          <span className="text-xs text-muted-foreground">{t('buyers.items.window', { days, from: fsi(cameBack.windowFrom), to: fsi(cameBack.windowTo) })}</span>
        )}
      </div>
    )
  } else if (state === 'too_early') body = words(counted ? t('buyers.cameBack.tooEarly', { days }) : t('buyers.cameBack.tooEarlyPlain'))
  else if (state === 'no_regular_period')
    body = words(counted ? t('buyers.cameBack.noRegularPeriod', { n: fsi(formatFigure(cameBack?.promotionDays ?? 0)), days }) : t('buyers.cameBack.noRegularPeriodPlain'))
  else if (state === 'not_built') body = words(t('buyers.cameBack.notBuilt'))
  // measured with no figures, or a state this page does not know: not available, in words
  else body = words(t('buyers.cameBack.unavailable'))
  return (
    <td className={`${td} text-start`} data-pp-came-back={state}>
      {body}
    </td>
  )
}
