import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import {
  ArrowLeftRight,
  CalendarClock,
  CornerUpLeft,
  Database,
  FileText,
  Link2,
  Package,
  Receipt,
  RotateCcw,
  ShieldCheck,
  Truck,
  Undo2,
  type LucideIcon,
} from 'lucide-react'
import { usePermissions } from '@/core/permissions'
import Ltr from '@/core/ui/Ltr'
import StatusBadge from '@/core/ui/StatusBadge'
import type { Severity } from '@/core/ui/severity'
import { fsi } from '@/core/util/bidi'
import { connectedView, type ConnectedView } from './connected'
import { Mono } from './parts'
import type { ConsoleAnswer } from './wire'

const ICON: Record<string, LucideIcon> = {
  original: CornerUpLeft,
  return: RotateCcw,
  exchange: ArrowLeftRight,
  delivery: Truck,
  order: Package,
  shadow: FileText,
  sap: Receipt,
  billing: Database,
  shift: CalendarClock,
  insurance: ShieldCheck,
  nphies: Undo2,
}

/** A few source codes read at a glance; every other state is shown raw, neutral. */
const STATE_SEV: Record<string, Severity> = { '53': 'ok', '51': 'bad', READY_TO_UNDISPENSE: 'warn', Voided: 'bad', OPEN: 'go', OpenAtStore: 'go' }

/**
 * Layout B's start column: the transaction's connected documents (ticket 1015; BackOffice spec 4695, door 4699; glossary
 * "Connected document"). One card per `connected[]` document, in the server's order: its kind, its number linked to its
 * own screen (`./connected`), the server's line about it, its state, and the table it was read from in small print. A
 * document whose source could not be read is kept, greyed, "could not be read". Nphies opens only for a holder of
 * `Nphies:03`; anyone else gets a tooltip naming the authorization. Before 4699 serves `connected`, the rail says so.
 */
export default function ConnectedRail({ c }: { c: ConsoleAnswer }) {
  const { t } = useTranslation('pos-transactions')
  const p = usePermissions()
  const docs = c.connected
  return (
    <nav className="flex min-w-0 flex-col gap-1.5" aria-label={t('console.connectedTitle')} data-pos-connected={docs === null ? 'pending' : 'rail'}>
      <h2 className="flex items-center gap-1.5 px-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        <Link2 className="h-3.5 w-3.5" aria-hidden /> {t('console.connectedTitle')}
      </h2>
      {docs === null ? (
        <p className="px-1 text-xs text-muted-foreground">{t('console.connectedPending')}</p>
      ) : docs.length === 0 ? (
        <p className="px-1 text-xs text-muted-foreground">{t('connected.none')}</p>
      ) : (
        docs.map((d, i) => <ConnectedCard key={`${d.kind}-${d.key}-${i}`} v={connectedView(d, c.header, p)} />)
      )}
    </nav>
  )
}

function ConnectedCard({ v }: { v: ConnectedView }) {
  const { t } = useTranslation('pos-transactions')
  const Icon = ICON[v.kind] ?? Link2
  const number = <Mono className="block truncate">{v.primary}</Mono>
  return (
    <div
      className={'flex min-w-0 gap-2 rounded-md border px-2.5 py-2 text-[0.8125rem] ' + (v.unavailable ? 'border-dashed border-border bg-muted text-muted-foreground' : 'border-border/60 bg-card')}
      data-connected-kind={v.kind}
      data-unavailable={v.unavailable ? 'yes' : 'no'}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        {/* The state badge drops under the kind word rather than clip it or itself (a 200 px rail). */}
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-1 gap-y-0.5">
          <span className="min-w-0 text-[11px] break-words text-muted-foreground" data-connected-word="">{t(`connected.kind.${v.kind}`, { defaultValue: v.kind })}</span>
          {v.state && (
            <span className="shrink-0" data-connected-state="">
              <StatusBadge sev={STATE_SEV[v.state] ?? 'mute'}>
                <Ltr>{v.state}</Ltr>
              </StatusBadge>
            </span>
          )}
        </div>
        {v.unavailable ? (
          <span className="text-xs italic" data-testid="pos-connected-unavailable">
            {t('connected.unavailable')}
          </span>
        ) : v.target && 'to' in v.target ? (
          <Link to={v.target.to} title={fsi(v.primary)} className="min-w-0 text-primary underline-offset-2 hover:underline" data-connected-link={v.target.to}>
            {number}
          </Link>
        ) : v.target && 'hint' in v.target ? (
          <span title={t('connected.askNphies', { authId: fsi(v.target.value) })} className="min-w-0 cursor-help" data-testid="pos-connected-hint">
            {number}
          </span>
        ) : (
          v.primary && (
            <span title={fsi(v.primary)} className="min-w-0">
              {number}
            </span>
          )
        )}
        {v.secondary && !v.unavailable && (
          <span className="text-xs break-words text-muted-foreground">
            <bdi>{v.secondary}</bdi>
          </span>
        )}
        <span className="truncate text-[10px] text-muted-foreground/80" title={fsi(v.source)}>
          <Ltr>{v.source}</Ltr>
        </span>
      </div>
    </div>
  )
}
