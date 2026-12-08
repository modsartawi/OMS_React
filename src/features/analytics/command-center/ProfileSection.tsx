import { Link } from 'react-router'
import type { HrefOf } from '@/core/findings/finding-card'
import type { CcTarget } from '@/core/models/command-center'
import Ltr from '@/core/ui/Ltr'
import { fsi } from '@/core/util/bidi'
import type { CcT } from './lang'
import { isFigure, type TableView } from './profile-table'

/**
 * A profile section (oms 949; shared with the store profile, 948; 1017 draws the shipped shapes through `./profile-table`):
 * its title and note, then its table — or, for a section the server marks `not-yet`, "Not available yet", and for one it
 * marks `not-available`, the server's "not available this morning" sentence with its last good day — and no figure. Both
 * profiles render every section
 * through this one component.
 *
 * A hand-rolled `<table>`, not AG Grid: the page switches direction live (decisions §3) and AG Grid reads its direction
 * once at mount (patterns §2).
 *
 * Bidi (`.claude/rules/bidi.md`): a text cell and a heading are free text (`<bdi>`); a figure is a machine value (`Ltr`),
 * isolated whole.
 */
export default function ProfileSection({ section, hrefOf, t }: { section: TableView; hrefOf: HrefOf; t: CcT }) {
  return (
    <section
      className={`flex min-w-0 flex-col gap-3 rounded-lg border border-border/60 bg-card p-4${section.wide ? ' lg:col-span-2' : ''}`}
      data-cc-profile-section={section.key}
      data-cc-state={section.state}
    >
      <h3 className="text-sm font-semibold tracking-tight">
        <bdi>{section.title}</bdi>
      </h3>
      {section.state === 'not-available-yet' ? (
        <NotAvailableYet reason={section.note} t={t} />
      ) : section.state === 'not-available' ? (
        <NotAvailableThisMorning reason={section.note} lastGood={section.lastGood} t={t} />
      ) : (
        <>
          {section.note && (
            <p className="text-xs text-muted-foreground" data-cc-note>
              <bdi>{section.note}</bdi>
            </p>
          )}
          {section.columns.length > 0 && <ProfileTable table={section} hrefOf={hrefOf} t={t} />}
        </>
      )}
    </section>
  )
}

/**
 * A section the warehouse cannot fill yet: the page's words and the server's reason, no figure.
 *
 * Why not the brief's `not-available` (4165 review B6): a brief section failed TONIGHT and carries its last good date; a
 * profile's "not available yet" section is one the warehouse has never been able to fill, with its reason and no date.
 */
export function NotAvailableYet({ reason, t }: { reason?: string; t: CcT }) {
  return (
    <div className="flex flex-col gap-1 text-sm" data-cc-not-available-yet>
      <p className="font-medium">{t('profile.notAvailableYet')}</p>
      {reason && (
        <p className="text-xs text-muted-foreground" data-cc-reason>
          <bdi>{reason}</bdi>
        </p>
      )}
    </div>
  )
}

/**
 * A section that failed THIS MORNING (1016: the store profile's cluster-fit `range` section when the cluster-fit copy was
 * stale or its run did not finish): the server's sentence, which names its last good day, and no figure. The last good
 * day gets its own line only when the sentence does not say it.
 */
export function NotAvailableThisMorning({ reason, lastGood, t }: { reason?: string; lastGood?: string; t: CcT }) {
  return (
    <div className="flex flex-col gap-1 text-sm" data-cc-not-available>
      <p>{reason ? <bdi>{reason}</bdi> : t('profile.notAvailable')}</p>
      {lastGood && !reason?.includes(lastGood) && (
        <p className="text-xs text-muted-foreground" data-cc-last-good>
          {t('profile.lastGood', { date: fsi(lastGood) })}
        </p>
      )}
    </div>
  )
}

const alignOf = (unit: string): string => (isFigure(unit) ? 'text-end tabular-nums' : 'text-start')

/** One table, its columns and rows in the server's order. Money is labelled as including VAT. */
export function ProfileTable({ table, hrefOf, t }: { table: TableView; hrefOf: HrefOf; t: CcT }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border/60 text-xs text-muted-foreground">
              {table.columns.map((column) => (
                <th key={column.key} scope="col" className={`px-2 py-1.5 font-medium ${alignOf(column.unit)}`}>
                  <bdi>{column.label}</bdi>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, i) => (
              <tr
                key={i}
                className={`border-b border-border/40 last:border-b-0 ${table.cut80 === i ? 'border-t-2 border-t-primary' : ''}`}
                data-cc-cut80={table.cut80 === i ? '' : undefined}
              >
                {table.columns.map((column) => (
                  <td key={column.key} className={`px-2 py-1.5 ${alignOf(column.unit)}`}>
                    {row.cells[column.key] && <ProfileCell text={row.cells[column.key]} unit={column.unit} target={row.targets?.[column.key]} hrefOf={hrefOf} />}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {table.cut80 !== undefined && <p className="text-xs text-muted-foreground">{t('profile.cut80')}</p>}
      {table.moneyInclVat && <p className="text-xs text-muted-foreground">{t('profile.inclVat')}</p>}
      {table.moneyStockAtCostSalesInclVat && <p className="text-xs text-muted-foreground">{t('profile.stockAtCostSalesInclVat')}</p>}
    </div>
  )
}

/** A cell's text; a cell with a target is a link (a pharmacy, a category). */
export function ProfileCell({ text, unit, target, hrefOf }: { text: string; unit: string; target?: CcTarget; hrefOf: HrefOf }) {
  const shown = isFigure(unit) || target?.kind === 'store' ? <Ltr>{text}</Ltr> : <bdi>{text}</bdi>
  return target ? (
    <Link to={hrefOf(target)} className="font-medium text-primary underline-offset-2 hover:underline" data-cc-target={target.kind}>
      {shown}
    </Link>
  ) : (
    shown
  )
}
