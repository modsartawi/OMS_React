import type { ReactNode } from 'react'
import type { ShopperGroup, ShopperGroupFigures } from '@/core/models/shoppers'
import Ltr from '@/core/ui/Ltr'
import { countShown, countText, groupNameIn, percentText, sarText, type ShopperCount, type ShopperLang, type ShopperT } from './figures'

/**
 * The shopper reading's shared pieces (oms 1059; reused by the promotion page's buyers, oms 1058): a count as the server
 * lets it be shown, a table of groups with its total row, and a group mix beside the chain's. Hand-rolled tables, not AG
 * Grid: the pages switch direction live and AG Grid reads its direction once at mount. Every figure is the server's; a
 * total row is the server's own total, never a sum worked out here, so the groups can be seen to add up to it.
 *
 * Bidi (`.claude/rules/bidi.md`): a figure is a machine value (`Ltr`), a server name free text (`<bdi>`).
 */

/** A count: the figure, "Fewer than N" in words, or nothing when withheld. `data-shoppers-count` names which. */
export function ShopperCountText({ figure, t }: { figure: ShopperCount; t: ShopperT }) {
  const shown = countShown(figure)
  if (shown.kind === 'count')
    return (
      <span data-shoppers-count="count">
        <Ltr>{countText(figure, t)}</Ltr>
      </span>
    )
  if (shown.kind === 'fewer')
    return (
      <span className="text-muted-foreground" data-shoppers-count="fewer">
        {countText(figure, t)}
      </span>
    )
  return <span data-shoppers-count="withheld" />
}

/** A money or share figure (a sentence with its number already isolated, `sarText` / `percentText`), isolated whole as
 * text in its own direction; nothing when the server sent none. */
export function FigureText({ text }: { text: string }) {
  return text ? <bdi>{text}</bdi> : null
}

const th = 'px-2 py-1.5 font-medium'
const td = 'px-2 py-1.5'
const num = 'text-end tabular-nums'

/** One row of a group table: its key (`data-shoppers-row`), its label and its figures. */
export interface GroupRow {
  key: string
  label: ReactNode
  figures: ShopperCount & { sales: number | null; discount: number | null; depth: number | null }
}

/**
 * Groups with members, sales, discount and depth, and the server's total last (`data-shoppers-row="total"`), so a reader
 * sees the shown groups add up to it (a hidden group is the gap, never filled in).
 */
export function GroupTable({ rows, total, labelHeader, t }: { rows: readonly GroupRow[]; total?: GroupRow['figures']; labelHeader: string; t: ShopperT }) {
  const line = (key: string, label: ReactNode, f: GroupRow['figures'], strong = false) => (
    <tr key={key} className={`border-b border-border/40 last:border-b-0 ${strong ? 'border-t-2 border-t-border font-semibold' : ''}`} data-shoppers-row={key}>
      <td className={`${td} text-start`}>{label}</td>
      <td className={`${td} ${num}`}>
        <ShopperCountText figure={f} t={t} />
      </td>
      <td className={`${td} ${num}`}>
        <FigureText text={sarText(f.sales, t)} />
      </td>
      <td className={`${td} ${num}`}>
        <FigureText text={sarText(f.discount, t)} />
      </td>
      <td className={`${td} ${num}`}>
        <FigureText text={percentText(f.depth, t)} />
      </td>
    </tr>
  )
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border/60 text-xs text-muted-foreground">
            <th scope="col" className={`${th} text-start`}>
              {labelHeader}
            </th>
            <th scope="col" className={`${th} ${num}`}>
              {t('column.members')}
            </th>
            <th scope="col" className={`${th} ${num}`}>
              {t('column.sales')}
            </th>
            <th scope="col" className={`${th} ${num}`}>
              {t('column.discount')}
            </th>
            <th scope="col" className={`${th} ${num}`}>
              {t('column.depth')}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => line(row.key, row.label, row.figures))}
          {total && line('total', t('total'), total, true)}
        </tbody>
      </table>
    </div>
  )
}

/** A server group as a table row: its code keys the row, its name (in `lang`) labels it. */
export const groupRow = (group: ShopperGroup, lang: ShopperLang): GroupRow => ({ key: group.group, label: <bdi>{groupNameIn(group, lang)}</bdi>, figures: group })

/**
 * A group mix beside the chain's (the category profile's card; oms 1058's promotion buyers): each group's members and
 * sales here, and the chain's members in the same group; the total row is the buyers here and the chain's members.
 * The groups are matched by code, in `here`'s order, then any group only the chain names.
 */
export function MixTable({
  here,
  chain,
  hereTotal,
  chainTotal,
  labelHeader,
  name,
  lang,
  t,
}: {
  here: readonly ShopperGroup[]
  chain: readonly ShopperGroup[]
  hereTotal: ShopperGroupFigures
  chainTotal: ShopperGroupFigures
  labelHeader: string
  /** `data-shoppers-mix`: which grouping the table is. */
  name: string
  lang: ShopperLang
  t: ShopperT
}) {
  // Every group either side names, `here`'s order first: a chain group missing here keeps its chain figure.
  const groups = [...here, ...chain.filter((c) => !here.some((h) => h.group === c.group))]
  const line = (key: string, label: ReactNode, h: ShopperGroupFigures | undefined, c: ShopperGroupFigures | undefined, strong = false) => (
    <tr key={key} className={`border-b border-border/40 last:border-b-0 ${strong ? 'border-t-2 border-t-border font-semibold' : ''}`} data-shoppers-row={key}>
      <td className={`${td} text-start`}>{label}</td>
      <td className={`${td} ${num}`}>{h && <ShopperCountText figure={h} t={t} />}</td>
      <td className={`${td} ${num}`}>{h && <FigureText text={sarText(h.sales, t)} />}</td>
      <td className={`${td} ${num}`}>{c && <ShopperCountText figure={c} t={t} />}</td>
    </tr>
  )
  return (
    <div className="overflow-x-auto" data-shoppers-mix={name}>
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border/60 text-xs text-muted-foreground">
            <th scope="col" className={`${th} text-start`}>
              {labelHeader}
            </th>
            <th scope="col" className={`${th} ${num}`}>
              {t('mix.hereMembers')}
            </th>
            <th scope="col" className={`${th} ${num}`}>
              {t('mix.hereSales')}
            </th>
            <th scope="col" className={`${th} ${num}`}>
              {t('mix.chainMembers')}
            </th>
          </tr>
        </thead>
        <tbody>
          {groups.map((group) =>
            line(group.group, <bdi>{groupNameIn(group, lang)}</bdi>, here.find((h) => h.group === group.group), chain.find((c) => c.group === group.group)),
          )}
          {line('total', t('total'), hereTotal, chainTotal, true)}
        </tbody>
      </table>
    </div>
  )
}
