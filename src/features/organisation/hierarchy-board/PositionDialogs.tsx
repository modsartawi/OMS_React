import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import Field from '@/core/ui/Field'
import Select from '@/core/ui/Select'
import { formatPair, fsi } from '@/core/util/bidi'
import { localizedName } from '@/core/util/localized-name'
import ActionDialog, { NameFields } from './ActionDialog'
import { ORG_DOORS } from './api'
import { findNode, flatten, type BoardNode } from './board-tree'
import { childLevel, holderAbove, lineChildLevel, lineTopLevel, openInLineBody, parentChoices, seedStillPossible, type DialogCtx, type OpenParent } from './dialog-ctx'
import { latinNameProblem } from './dialog-form'
import { LevelLabel } from './PositionBits'

/**
 * The position dialogs (ticket 1002), each on the shared frame: Make vacant (`Seats/End`), Open a position under this
 * one (`Positions`), Close (`Positions/Close`), Rename (`Positions/Rename`, in force at once), Merge a patch into
 * another (`Positions/Merge`) and Move under another position (`Positions/Reparent`).
 */
export interface PositionDialogProps {
  ctx: DialogCtx
  positionId: string
  onClose: () => void
}

function Subject({ node, label }: { node: BoardNode; label: string }) {
  const { i18n } = useTranslation('hierarchy-board')
  return (
    <p className="flex flex-wrap items-baseline gap-1.5 text-sm" data-dialog-subject={node.position.positionId}>
      <span className="text-muted-foreground">{label}</span>
      <bdi className="font-semibold">{localizedName(node.position, i18n.language)}</bdi>
      <span className="text-xs text-muted-foreground">
        <LevelLabel levelCode={node.position.levelCode} />
      </span>
    </p>
  )
}

export function VacateDialog({ ctx, positionId, onClose }: PositionDialogProps) {
  const { t, i18n } = useTranslation('hierarchy-board')
  const node = findNode(ctx.roots, positionId)
  if (!node) return null
  const holder = node.position.holder
  const acting = holderAbove(ctx.roots, positionId)
  return (
    <ActionDialog
      hook="vacate"
      title={t('dialog.vacate.title')}
      door={ORG_DOORS.vacate}
      defaultDate={ctx.defaultDate}
      today={ctx.today}
      dateLabel={t('dialog.vacate.date')}
      body={(dated) => ({ positionId, ...dated })}
      onClose={onClose}
    >
      <Subject node={node} label={t('dialog.seat.position')} />
      {holder && (
        <p className="text-sm">
          {t('dialog.vacate.leaves')} <bdi className="font-semibold">{localizedName(holder, i18n.language)}</bdi>
        </p>
      )}
      <p className="text-xs text-muted-foreground" data-vacate-acting="">
        {acting ? (
          <>
            {t('dialog.vacate.acting')} <bdi className="font-semibold">{localizedName(acting, i18n.language)}</bdi>
          </>
        ) : (
          t('tree.nobodyActs')
        )}
      </p>
    </ActionDialog>
  )
}

export function OpenPositionDialog({ ctx, positionId, onClose }: PositionDialogProps) {
  const { t } = useTranslation('hierarchy-board')
  const node = findNode(ctx.roots, positionId)
  const [names, setNames] = useState({ nameEn: '', nameAr: '' })
  const [personId, setPersonId] = useState('')
  const level = node ? childLevel(node.position.levelCode) : null
  if (!node || !level) return null
  return (
    <ActionDialog
      hook="open"
      title={t('dialog.open.title')}
      door={ORG_DOORS.open}
      defaultDate={ctx.defaultDate}
      today={ctx.today}
      blocked={latinNameProblem(names.nameEn) !== null || !names.nameAr.trim()}
      body={(dated) => ({ levelCode: level, parentPositionId: positionId, nameEn: names.nameEn.trim(), nameAr: names.nameAr.trim(), personId: personId || null, ...dated })}
      onClose={onClose}
    >
      <Subject node={node} label={t('dialog.open.under')} />
      <p className="text-sm">
        <span className="text-muted-foreground">{t('dialog.open.level')}</span> <LevelLabel levelCode={level} />
      </p>
      <NameFields nameEn={names.nameEn} nameAr={names.nameAr} onChange={(p) => setNames((n) => ({ ...n, ...p }))} />
      <OpenPersonField ctx={ctx} value={personId} onChange={setPersonId} />
    </ActionDialog>
  )
}

/** "Seat a person (optional)": the People list, blank = opens vacant. */
function OpenPersonField({ ctx, value, onChange }: { ctx: DialogCtx; value: string; onChange: (personId: string) => void }) {
  const { t, i18n } = useTranslation('hierarchy-board')
  return (
    <Field label={t('dialog.open.person')}>
      <Select value={value} onChange={(e) => onChange(e.target.value)} data-open-person="">
        <option value="">{t('dialog.open.vacant')}</option>
        {(ctx.people ?? []).map((x) => (
          <option key={x.personId} value={x.personId}>
            {fsi(formatPair(x.employeeNumber, localizedName(x, i18n.language)))}
          </option>
        ))}
      </Select>
    </Field>
  )
}

/**
 * Ticket 1041: open a position on a line — at its top (an empty Operations tree; OPX; Pro, whose every position is a top
 * one) or under an OPX row. While the Operations tree is empty it says that the BusinessMonitor seed then can no longer run.
 */
export function OpenInLineDialog({
  ctx,
  lineCode,
  parent,
  onClose,
}: {
  ctx: DialogCtx
  lineCode: string
  parent: (OpenParent & { nameEn: string; nameAr: string }) | null
  onClose: () => void
}) {
  const { t, i18n } = useTranslation('hierarchy-board')
  const [names, setNames] = useState({ nameEn: '', nameAr: '' })
  const [personId, setPersonId] = useState('')
  const level = parent ? lineChildLevel(parent.levelCode) : lineTopLevel(lineCode)
  if (!level) return null
  return (
    <ActionDialog
      hook="openIn"
      title={parent ? t('dialog.open.title') : t('dialog.openTop.title')}
      door={ORG_DOORS.open}
      defaultDate={ctx.defaultDate}
      today={ctx.today}
      blocked={latinNameProblem(names.nameEn) !== null || !names.nameAr.trim()}
      body={(dated) => openInLineBody(lineCode, parent, names, personId, dated)}
      onClose={onClose}
    >
      {parent ? (
        <p className="flex flex-wrap items-baseline gap-1.5 text-sm" data-dialog-subject={parent.positionId}>
          <span className="text-muted-foreground">{t('dialog.open.under')}</span>
          <bdi className="font-semibold">{localizedName(parent, i18n.language)}</bdi>
          <span className="text-xs text-muted-foreground">
            <LevelLabel levelCode={parent.levelCode} />
          </span>
        </p>
      ) : (
        <p className="text-sm text-muted-foreground" data-open-at-top={lineCode}>
          {t('dialog.openTop.atTop')}
        </p>
      )}
      <p className="text-sm">
        <span className="text-muted-foreground">{t('dialog.open.level')}</span> <LevelLabel levelCode={level} />
      </p>
      {seedStillPossible(ctx.roots) && (
        <p className="rounded-md border border-attention-border bg-attention-050 px-2 py-1.5 text-xs text-attention-800" data-open-seed-note="">
          {t('dialog.openTop.seedNote')}
        </p>
      )}
      <NameFields nameEn={names.nameEn} nameAr={names.nameAr} onChange={(p) => setNames((n) => ({ ...n, ...p }))} />
      <OpenPersonField ctx={ctx} value={personId} onChange={setPersonId} />
    </ActionDialog>
  )
}

export function ClosePositionDialog({ ctx, positionId, onClose }: PositionDialogProps) {
  const { t } = useTranslation('hierarchy-board')
  const node = findNode(ctx.roots, positionId)
  if (!node) return null
  return (
    <ActionDialog
      hook="close"
      title={t('dialog.close.title')}
      door={ORG_DOORS.close}
      defaultDate={ctx.defaultDate}
      today={ctx.today}
      dateLabel={t('dialog.close.date')}
      body={(dated) => ({ positionId, ...dated })}
      onClose={onClose}
    >
      <Subject node={node} label={t('dialog.close.closes')} />
      <p className="text-xs text-muted-foreground">{t('dialog.close.hint')}</p>
    </ActionDialog>
  )
}

export function RenameDialog({ ctx, positionId, onClose }: PositionDialogProps) {
  const { t } = useTranslation('hierarchy-board')
  const node = findNode(ctx.roots, positionId)
  const [names, setNames] = useState({ nameEn: node?.position.nameEn ?? '', nameAr: node?.position.nameAr ?? '' })
  if (!node) return null
  const unchanged = names.nameEn.trim() === node.position.nameEn && names.nameAr.trim() === node.position.nameAr
  return (
    <ActionDialog
      hook="rename"
      title={t('dialog.rename.title')}
      door={ORG_DOORS.rename}
      dated={false}
      defaultDate={ctx.defaultDate}
      today={ctx.today}
      blocked={unchanged || latinNameProblem(names.nameEn) !== null || !names.nameAr.trim()}
      body={({ note, reasonCode }) => ({ positionId, nameEn: names.nameEn.trim(), nameAr: names.nameAr.trim(), note, reasonCode })}
      onClose={onClose}
    >
      <Subject node={node} label={t('dialog.seat.position')} />
      <NameFields nameEn={names.nameEn} nameAr={names.nameAr} onChange={(p) => setNames((n) => ({ ...n, ...p }))} />
      <p className="text-xs text-muted-foreground">{t('dialog.rename.hint')}</p>
    </ActionDialog>
  )
}

export function MergeDialog({ ctx, positionId, onClose }: PositionDialogProps) {
  const { t, i18n } = useTranslation('hierarchy-board')
  const node = findNode(ctx.roots, positionId)
  const [survivor, setSurvivor] = useState('')
  if (!node) return null
  const others = flatten(ctx.roots).filter((n) => n.isPatch && n.position.positionId !== positionId)
  return (
    <ActionDialog
      hook="merge"
      title={t('dialog.merge.title')}
      door={ORG_DOORS.merge}
      defaultDate={ctx.defaultDate}
      today={ctx.today}
      body={(dated) => (survivor ? { mergedPositionId: positionId, survivorPositionId: survivor, ...dated } : null)}
      onClose={onClose}
    >
      <Subject node={node} label={t('dialog.close.closes')} />
      <Field label={t('dialog.merge.survivor')}>
        <Select value={survivor} onChange={(e) => setSurvivor(e.target.value)} data-merge-survivor="">
          <option value="">{t('dialog.merge.pick')}</option>
          {others.map((n) => (
            <option key={n.position.positionId} value={n.position.positionId}>
              {fsi(localizedName(n.position, i18n.language))}
            </option>
          ))}
        </Select>
      </Field>
      <p className="text-xs text-muted-foreground">{t('dialog.merge.hint')}</p>
    </ActionDialog>
  )
}

export function ReparentDialog({ ctx, positionId, onClose }: PositionDialogProps) {
  const { t, i18n } = useTranslation('hierarchy-board')
  const node = findNode(ctx.roots, positionId)
  const [parent, setParent] = useState('')
  if (!node) return null
  return (
    <ActionDialog
      hook="reparent"
      title={t('dialog.reparent.title')}
      door={ORG_DOORS.reparent}
      defaultDate={ctx.defaultDate}
      today={ctx.today}
      body={(dated) => (parent ? { positionId, parentPositionId: parent, ...dated } : null)}
      onClose={onClose}
    >
      <Subject node={node} label={t('dialog.seat.position')} />
      <Field label={t('dialog.reparent.parent')} hint={t('dialog.reparent.hint')}>
        <Select value={parent} onChange={(e) => setParent(e.target.value)} data-reparent-parent="">
          <option value="">{t('dialog.reparent.pick')}</option>
          {parentChoices(ctx.roots, node).map((n) => (
            <option key={n.position.positionId} value={n.position.positionId}>
              {fsi(localizedName(n.position, i18n.language))}
            </option>
          ))}
        </Select>
      </Field>
    </ActionDialog>
  )
}
