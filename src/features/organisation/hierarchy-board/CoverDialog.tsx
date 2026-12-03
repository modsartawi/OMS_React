import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { OrgDeputyCover } from '@/core/organisation/board'
import Button from '@/core/ui/Button'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import Select from '@/core/ui/Select'
import { formatPair, formatRange, fsi } from '@/core/util/bidi'
import { localizedName } from '@/core/util/localized-name'
import ActionDialog from './ActionDialog'
import Pill from './Pill'
import { coverDoors } from './api'
import { findNode, storesUnder } from './board-tree'
import type { DialogCtx } from './dialog-ctx'
import { coverEndProblem } from './dialog-form'

/**
 * Deputy cover (ticket 1002) — the only action a manager has: on a position that is theirs, through the `Covers/Mine*`
 * doors (`board.readOnly`); head office uses `Covers*`. Lists the position's covers (End early… for a running one,
 * Cancel… for a planned one), then a new cover: the deputy (anyone but the holder), all or chosen stores, the first
 * day (the frame's date) and the last day — required, not before the first.
 */
export default function CoverDialog({ ctx, positionId, onClose }: { ctx: DialogCtx; positionId: string; onClose: () => void }) {
  const { t, i18n } = useTranslation('hierarchy-board')
  const node = findNode(ctx.roots, positionId)
  const [deputy, setDeputy] = useState('')
  const [allStores, setAllStores] = useState(true)
  const [picked, setPicked] = useState<string[]>([])
  const [until, setUntil] = useState('')
  const [sub, setSub] = useState<{ mode: 'end' | 'cancel'; cover: OrgDeputyCover } | null>(null)
  if (!node) return null
  const doors = coverDoors(ctx.readOnly)
  if (sub) return <CoverStopDialog ctx={ctx} mode={sub.mode} cover={sub.cover} door={sub.mode === 'end' ? doors.end : doors.cancel} onClose={onClose} />

  const p = node.position
  const stores = storesUnder(node)
  const live = p.deputies.filter((c) => c.toDate.slice(0, 10) >= ctx.today)
  const toggle = (code: string) => setPicked((s) => (s.includes(code) ? s.filter((c) => c !== code) : [...s, code]))
  const storesOk = allStores || picked.length > 0

  return (
    <ActionDialog
      hook="cover"
      title={t('dialog.cover.title')}
      door={doors.set}
      defaultDate={ctx.defaultDate}
      today={ctx.today}
      dateLabel={t('dialog.cover.from')}
      body={(dated) =>
        deputy && storesOk && !coverEndProblem(dated.effectiveDate ?? '', until, ctx.today)
          ? { deputyPersonId: deputy, positionId, toDate: until, allStores, storeCodes: allStores ? [] : picked, ...dated }
          : null
      }
      onClose={onClose}
    >
      {(form) => {
        const endProblem = until || form.date ? coverEndProblem(form.date, until, ctx.today) : null
        return (
          <>
            <p className="text-sm">
              <span className="text-muted-foreground">{t('dialog.seat.position')}</span> <bdi className="font-semibold">{localizedName(p, i18n.language)}</bdi>
            </p>
            {ctx.readOnly && <p className="text-xs text-muted-foreground">{t('dialog.cover.mine')}</p>}
            {live.length > 0 && (
              <section className="flex flex-col gap-1" data-cover-existing="">
                <h3 className="text-xs font-semibold text-muted-foreground">{t('dialog.cover.existing')}</h3>
                <ul className="flex flex-col gap-1 text-xs">
                  {live.map((c) => {
                    const planned = c.fromDate.slice(0, 10) > ctx.today
                    return (
                      <li key={c.coverId} className="flex flex-wrap items-center gap-1.5 rounded-md border border-border px-2 py-1" data-cover={c.coverId}>
                        <bdi className="font-medium">{c.deputy ? localizedName(c.deputy, i18n.language) : ''}</bdi>
                        <Ltr>{formatRange(c.fromDate.slice(0, 10), c.toDate.slice(0, 10))}</Ltr>
                        {!c.allStores && (
                          <Pill tone="mute" title={fsi(c.storeCodes.join(' '))}>
                            <Ltr>{c.storeCodes.length}</Ltr>
                          </Pill>
                        )}
                        <span className="ms-auto">
                          <Button variant="text" onClick={() => setSub({ mode: planned ? 'cancel' : 'end', cover: c })} data-cover-stop={planned ? 'cancel' : 'end'}>
                            {planned ? t('dialog.cover.cancelPlanned') : t('dialog.cover.endEarly')}
                          </Button>
                        </span>
                      </li>
                    )
                  })}
                </ul>
              </section>
            )}
            <Field label={t('dialog.cover.deputy')}>
              <Select value={deputy} onChange={(e) => setDeputy(e.target.value)} data-cover-deputy="">
                <option value="">{t('dialog.cover.pickDeputy')}</option>
                {(ctx.people ?? [])
                  .filter((x) => x.personId !== p.holder?.personId)
                  .map((x) => (
                    <option key={x.personId} value={x.personId}>
                      {fsi(formatPair(x.employeeNumber, localizedName(x, i18n.language)))}
                    </option>
                  ))}
              </Select>
            </Field>
            <fieldset className="flex flex-col gap-1" data-cover-stores="">
              <legend className="text-xs font-medium text-muted-foreground">{t('dialog.cover.stores')}</legend>
              <label className="flex items-center gap-2 text-sm">
                <input type="radio" name="cover-stores" checked={allStores} onChange={() => setAllStores(true)} data-cover-all="" />
                {t('dialog.cover.all')} <Ltr>{stores.length}</Ltr>
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input type="radio" name="cover-stores" checked={!allStores} onChange={() => setAllStores(false)} data-cover-some="" />
                {t('dialog.cover.some')}
              </label>
              {!allStores && (
                <div className="grid max-h-32 grid-cols-[repeat(auto-fill,minmax(6rem,1fr))] gap-1 overflow-auto ps-6">
                  {stores.map((s) => (
                    <label key={s.storeCode} className="flex items-center gap-1 text-xs">
                      <input type="checkbox" checked={picked.includes(s.storeCode)} onChange={() => toggle(s.storeCode)} data-cover-store={s.storeCode} />
                      <span className="font-mono">
                        <Ltr>{s.storeCode}</Ltr>
                      </span>
                    </label>
                  ))}
                </div>
              )}
            </fieldset>
            <Field label={t('dialog.cover.until')} error={endProblem ? <span data-cover-end-problem={endProblem}>{t(`dialog.cover.${endProblem}`)}</span> : undefined}>
              <Input type="date" value={until} onChange={(e) => setUntil(e.target.value)} data-cover-until="" />
            </Field>
            <p className="text-xs text-muted-foreground">{t('dialog.cover.hint')}</p>
          </>
        )
      }}
    </ActionDialog>
  )
}

/** End a running cover early (`…/End`, the first day no longer covered) or cancel a planned one (`…/Cancel`). */
function CoverStopDialog({ ctx, mode, cover, door, onClose }: { ctx: DialogCtx; mode: 'end' | 'cancel'; cover: OrgDeputyCover; door: Parameters<typeof ActionDialog>[0]['door']; onClose: () => void }) {
  const { t, i18n } = useTranslation('hierarchy-board')
  return (
    <ActionDialog
      hook={mode === 'end' ? 'coverEnd' : 'coverCancel'}
      title={mode === 'end' ? t('dialog.cover.endTitle') : t('dialog.cover.cancelTitle')}
      door={door}
      dated={mode === 'end'}
      defaultDate={ctx.defaultDate}
      today={ctx.today}
      dateLabel={t('dialog.cover.endDate')}
      body={(dated) => (mode === 'end' ? { coverId: cover.coverId, ...dated } : { coverId: cover.coverId, note: dated.note })}
      onClose={onClose}
    >
      <p className="flex flex-wrap items-center gap-1.5 text-sm">
        <bdi className="font-semibold">{cover.deputy ? localizedName(cover.deputy, i18n.language) : ''}</bdi>
        <Ltr>{formatRange(cover.fromDate.slice(0, 10), cover.toDate.slice(0, 10))}</Ltr>
      </p>
      {mode === 'cancel' && <p className="text-xs text-muted-foreground">{t('dialog.cover.cancelHint')}</p>}
    </ActionDialog>
  )
}
