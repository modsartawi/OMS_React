import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Navigate } from 'react-router'
import { apiErrorMessage } from '@/core/api'
import { dirOf } from '@/core/command-center-routes'
import { CC_LANGS } from '@/core/models/command-center'
import { SHOPPER_BANDS, type ShopperReading } from '@/core/models/shoppers'
import { usePermissions } from '@/core/permissions'
import { figureText, groupNameIn, percentText, sarText, windowText, type ShopperLang, type ShopperT } from '@/core/shoppers/figures'
import { FigureText, GroupTable, groupRow, ShopperCountText } from '@/core/shoppers/ShopperTables'
import Chip from '@/core/ui/Chip'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import { fsi } from '@/core/util/bidi'
import { canOpenShoppers, shoppersLive } from './access'
import { isShoppersOff, readingQuery } from './api'
import { NS, useShoppersLang } from './lang'

/**
 * The Shoppers page (oms 1059, BackOffice spec 4952 "The shopper reading"; BO 4953 coverage and months active, 4954 the
 * frequency and promotion groups, 4955 the sensitivity bands): the chain's members over the window, read once from
 * `GET Analytics/Shoppers/Read`. Each grouping ends in the server's own total, so the groups can be seen to add up; a
 * group under the minimum shows "Fewer than N" in words, and a withheld one shows nothing. The group names and the
 * definitions are the server's, in both languages; the page's own words are the `shoppers` namespace. The page computes
 * no figure.
 *
 * Hidden until the rollout: without the build's `VITE_SHOPPERS=on` the page sends the reader home, as the promotion page
 * does (`./access`).
 */
export default function ShoppersPage() {
  const { lang, t, setLang } = useShoppersLang()
  const permissions = usePermissions()
  if (!shoppersLive()) return <Navigate to="/" replace />
  return (
    <div dir={dirOf(lang)} lang={lang} className="h-full" data-shoppers-page>
      <ScreenGate can={canOpenShoppers} ns={NS} t={t} title={t('title')} subtitle={t('subtitle')}>
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-start justify-end gap-2">
            <div className="flex items-center gap-1" role="group" aria-label={t('lang.label')}>
              {CC_LANGS.map((option) => (
                <Chip key={option} on={option === lang} lang={option} onClick={() => setLang(option)} data-shoppers-lang={option}>
                  {t(`lang.${option}`)}
                </Chip>
              ))}
            </div>
          </div>
          {permissions.settled && <Reading lang={lang} t={t} />}
        </div>
      </ScreenGate>
    </div>
  )
}

function Reading({ lang, t }: { lang: ShopperLang; t: ShopperT }) {
  const reading = useQuery(readingQuery())
  if (reading.isPending)
    return (
      <p className="text-sm text-muted-foreground" role="status">
        {t('loading')}
      </p>
    )
  if (reading.isError)
    return isShoppersOff(reading.error) ? (
      <p className="text-sm text-muted-foreground" data-shoppers-off>
        {t('switchedOff')}
      </p>
    ) : (
      <ErrorBanner message={apiErrorMessage(reading.error, t('loadFailed'))} />
    )
  if (!reading.data.available)
    return (
      <p className="text-sm text-muted-foreground" data-shoppers-not-built>
        {t('notBuilt')}
      </p>
    )
  return <Body reading={reading.data} lang={lang} t={t} />
}

function Section({ name, title, children }: { name: string; title: string; children: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-3 rounded-lg border border-border/60 bg-card p-4" data-shoppers-section={name}>
      <h2 className="text-sm font-semibold tracking-tight">{title}</h2>
      {children}
    </section>
  )
}

function Body({ reading, lang, t }: { reading: ShopperReading; lang: ShopperLang; t: ShopperT }) {
  const { totals } = reading
  // The chain's total as a group row's figures: shared numbers are in none of the groups, nor in it.
  const chainTotal = { members: totals.members, fewerThan: totals.fewerThan, withheld: false, sales: totals.sales, discount: totals.discount, depth: totals.depth }
  return (
    <div className="flex flex-col gap-4">
      <p className="flex flex-wrap gap-x-3 text-xs text-muted-foreground" data-shoppers-window>
        <span>{windowText(reading, t)}</span>
        <span>{t('moneyNote')}</span>
      </p>
      <Totals reading={reading} t={t} />
      <div className="grid gap-4 xl:grid-cols-2">
        <Section name="frequency" title={t('section.frequency')}>
          <GroupTable rows={reading.byFrequencyGroup.map((g) => groupRow(g, lang))} total={chainTotal} labelHeader={t('column.group')} t={t} />
        </Section>
        <Section name="promotion" title={t('section.promotion')}>
          <GroupTable rows={reading.byPromotionGroup.map((g) => groupRow(g, lang))} total={chainTotal} labelHeader={t('column.group')} t={t} />
        </Section>
      </div>
      <Section name="both" title={t('section.both')}>
        <BothGroups reading={reading} lang={lang} t={t} />
      </Section>
      <div className="grid gap-4 xl:grid-cols-2">
        <Section name="months" title={t('section.monthsActive')}>
          <GroupTable
            rows={reading.byMonthsActive.map((m) => ({ key: String(m.months), label: <Ltr>{figureText(m.months)}</Ltr>, figures: m }))}
            total={chainTotal}
            labelHeader={t('column.months')}
            t={t}
          />
        </Section>
        <Section name="sensitivity" title={t('section.sensitivity')}>
          <Sensitivity reading={reading} lang={lang} t={t} />
        </Section>
      </div>
      <Section name="coverage" title={t('section.coverage')}>
        <Coverage reading={reading} t={t} />
      </Section>
      <Section name="definitions" title={t('section.definitions')}>
        <ul className="flex list-disc flex-col gap-1 ps-5 text-sm">
          {reading.definitions.map((d) => (
            <li key={d.term} data-shoppers-term={d.term}>
              <bdi>{lang === 'ar' ? d.ar || d.en : d.en || d.ar}</bdi>
            </li>
          ))}
        </ul>
      </Section>
    </div>
  )
}

/** The chain's members and their money, then the shared numbers counted apart. */
function Totals({ reading, t }: { reading: ShopperReading; t: ShopperT }) {
  const { totals } = reading
  const tiles: [string, ReactNode][] = [
    ['members', <ShopperCountText key="m" figure={totals} t={t} />],
    ['sales', <FigureText key="s" text={sarText(totals.sales, t)} />],
    ['discount', <FigureText key="d" text={sarText(totals.discount, t)} />],
    ['depth', <FigureText key="p" text={percentText(totals.depth, t)} />],
    ['visits', <Ltr key="v">{figureText(totals.shoppingDays)}</Ltr>],
    ['promotionVisits', <Ltr key="pv">{figureText(totals.promotionDays)}</Ltr>],
    ['receipts', <Ltr key="r">{figureText(totals.receipts)}</Ltr>],
    ['promotionReceipts', <Ltr key="pr">{figureText(totals.promotionReceipts)}</Ltr>],
    ['shared', <ShopperCountText key="sh" figure={{ members: totals.sharedNumbers, fewerThan: totals.sharedFewerThan }} t={t} />],
    ['sharedSales', <FigureText key="ss" text={sarText(totals.sharedSales, t)} />],
    ['sharedDiscount', <FigureText key="sd" text={sarText(totals.sharedDiscount, t)} />],
  ]
  return (
    <Section name="totals" title={t('section.totals')}>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {tiles.map(([key, value]) => (
          <div key={key} className="flex flex-col gap-0.5" data-shoppers-total={key}>
            <dt className="text-xs text-muted-foreground">{t(`totals.${key}`)}</dt>
            <dd className="text-base font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </Section>
  )
}

const th = 'px-2 py-1.5 font-medium'
const td = 'px-2 py-1.5 text-end tabular-nums'

/**
 * Members by both groups: frequency groups down, promotion groups across. Each row ends in its frequency group's total and
 * the last row holds each promotion group's total, with the chain's in the corner: all the server's figures.
 */
function BothGroups({ reading, lang, t }: { reading: ShopperReading; lang: ShopperLang; t: ShopperT }) {
  const cell = (frequency: string, promotion: string) => reading.byBothGroups.find((c) => c.frequency === frequency && c.promotion === promotion)
  return (
    <div className="flex flex-col gap-1">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border/60 text-xs text-muted-foreground">
              <th scope="col" className={`${th} text-start`}>
                {t('column.group')}
              </th>
              {reading.byPromotionGroup.map((p) => (
                <th key={p.group} scope="col" className={`${th} text-end`}>
                  <bdi>{groupNameIn(p, lang)}</bdi>
                </th>
              ))}
              <th scope="col" className={`${th} text-end`}>
                {t('total')}
              </th>
            </tr>
          </thead>
          <tbody>
            {reading.byFrequencyGroup.map((f) => (
              <tr key={f.group} className="border-b border-border/40" data-shoppers-row={f.group}>
                <th scope="row" className={`${th} text-start`}>
                  <bdi>{groupNameIn(f, lang)}</bdi>
                </th>
                {reading.byPromotionGroup.map((p) => {
                  const c = cell(f.group, p.group)
                  return <td key={p.group} className={td}>{c && <ShopperCountText figure={c} t={t} />}</td>
                })}
                <td className={`${td} font-semibold`}>
                  <ShopperCountText figure={f} t={t} />
                </td>
              </tr>
            ))}
            <tr className="border-t-2 border-t-border font-semibold" data-shoppers-row="total">
              <th scope="row" className={`${th} text-start`}>
                {t('total')}
              </th>
              {reading.byPromotionGroup.map((p) => (
                <td key={p.group} className={td}>
                  <ShopperCountText figure={p} t={t} />
                </td>
              ))}
              <td className={td}>
                <ShopperCountText figure={reading.totals} t={t} />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">{t('both.caption')}</p>
    </div>
  )
}

/** The scored members of each frequency group by band, lowest score first; the scored count is the bands' total. */
function Sensitivity({ reading, lang, t }: { reading: ShopperReading; lang: ShopperLang; t: ShopperT }) {
  const bands = SHOPPER_BANDS
  const nameOf = (code: string): ReactNode => {
    const group = reading.byFrequencyGroup.find((g) => g.group === code)
    return <bdi>{group ? groupNameIn(group, lang) : code}</bdi>
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border/60 text-xs text-muted-foreground">
            <th scope="col" className={`${th} text-start`}>
              {t('column.group')}
            </th>
            <th scope="col" className={`${th} text-end`}>
              {t('column.months')}
            </th>
            {bands.map((band) => (
              <th key={band} scope="col" className={`${th} text-end`}>
                {t(`band.${band}`, { defaultValue: band })}
              </th>
            ))}
            <th scope="col" className={`${th} text-end`}>
              {t('column.scored')}
            </th>
          </tr>
        </thead>
        <tbody>
          {reading.sensitivity.map((g) => (
            <tr key={g.group} className="border-b border-border/40 last:border-b-0" data-shoppers-row={g.group}>
              <th scope="row" className={`${th} text-start`}>
                {nameOf(g.group)}
              </th>
              <td className={td}>
                <Ltr>{g.monthsActive}</Ltr>
              </td>
              {bands.map((band) => {
                const b = g.bands.find((x) => x.band === band)
                return <td key={band} className={td}>{b && <ShopperCountText figure={b} t={t} />}</td>
              })}
              <td className={`${td} font-semibold`}>
                <ShopperCountText figure={{ members: g.scored, fewerThan: g.fewerThan, withheld: g.withheld }} t={t} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** A category whose members are hidden (fewer than the minimum, or withheld beside one) is listed but left out of the
 * total whole (BO `ShopperReadingService.WithholdCategories`), or the total less the shown rows would give its money back. */
const leftOutOfTotal = (c: { members: number | null }): boolean => c.members === null

/** Each category's sales and how much of it carries a member, largest first; the total over the categories shown, and each
 * row left out of it marked in words. */
function Coverage({ reading, t }: { reading: ShopperReading; t: ShopperT }) {
  const total = reading.coverageTotal
  return (
    <div className="flex flex-col gap-1">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border/60 text-xs text-muted-foreground">
              <th scope="col" className={`${th} text-start`}>
                {t('column.category')}
              </th>
              {(['categorySales', 'salesWithMember', 'share', 'discountShare', 'members'] as const).map((k) => (
                <th key={k} scope="col" className={`${th} text-end`}>
                  {t(`column.${k}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {reading.coverage.map((c) => (
              <tr key={c.category} className="border-b border-border/40" data-shoppers-row={c.category} data-shoppers-left-out={leftOutOfTotal(c) ? '' : undefined}>
                <th scope="row" className={`${th} text-start`}>
                  <bdi>{c.category}</bdi>
                  {leftOutOfTotal(c) && <span className="block text-xs font-normal text-muted-foreground">{t('coverage.notInTotal')}</span>}
                </th>
                <td className={td}>
                  <FigureText text={sarText(c.sales, t)} />
                </td>
                <td className={td}>
                  <FigureText text={sarText(c.salesWithMember, t)} />
                </td>
                <td className={td}>
                  <FigureText text={percentText(c.share, t)} />
                </td>
                <td className={td}>
                  <FigureText text={percentText(c.discountShare, t)} />
                </td>
                <td className={td}>
                  <ShopperCountText figure={c} t={t} />
                </td>
              </tr>
            ))}
            <tr className="border-t-2 border-t-border font-semibold" data-shoppers-row="total">
              <th scope="row" className={`${th} text-start`}>
                {t('coverage.total')}
              </th>
              <td className={td}>
                <FigureText text={sarText(total.sales, t)} />
              </td>
              <td className={td}>
                <FigureText text={sarText(total.salesWithMember, t)} />
              </td>
              <td className={td}>
                <FigureText text={percentText(total.share, t)} />
              </td>
              <td className={td}>
                <FigureText text={percentText(total.discountShare, t)} />
              </td>
              <td className={td} />
            </tr>
          </tbody>
        </table>
      </div>
      {total.categoriesLeftOut > 0 && <p className="text-xs text-muted-foreground">{t('coverage.leftOut', { n: fsi(figureText(total.categoriesLeftOut)) })}</p>}
    </div>
  )
}
