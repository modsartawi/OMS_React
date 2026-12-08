import { useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import { FileUp, Pencil, Plus } from 'lucide-react'
import { apiErrorCode } from '@/core/api'
import { canMaintainFieldVisitChecklist, useFvAccess } from '@/core/field-visits/access'
import { sectionNameOf, wordingOf } from '@/core/field-visits/lang'
import { FV_LEVELS, type FvChecklistChange, type FvChecklistImportResult, type FvChecklistItem, type FvChecklistSection, type FvChecklistVersion } from '@/core/models/field-visits'
import Button from '@/core/ui/Button'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import Select from '@/core/ui/Select'
import StatusBadge from '@/core/ui/StatusBadge'
import Textarea from '@/core/ui/Textarea'
import { fsi } from '@/core/util/bidi'
import { DESK_KEYS, deskApi } from './api'
import {
  CL_NAME_MAX,
  CL_NOTE_MAX,
  CL_TEXT_MAX,
  itemChangeOf,
  itemDraftOf,
  sectionChangeOf,
  sectionDraftOf,
  versionRows,
  type ItemDraft,
  type SectionDraft,
} from './checklist'
import { DeskFrame, DeskOff, Failed, LevelText, NS, Panel, Spinner, useDesk, type DeskT } from './parts'

/** The sources of a version (`FvChecklistSources`), in words. */
const SOURCES = new Set(['SEED', 'EDIT', 'IMPORT'])

/**
 * Field visits — the checklist master (oms 1062, BackOffice spec 4966 / 4968): the current version's sections and items in
 * English and Arabic, compulsory or optional, the levels that answer each, retired ones shown; every version with who, when
 * and why. Each change (add, reword, reorder, retire, compulsory, levels) makes ONE new version, and the page says which:
 * the version the change made is named at the top and marked in the list (`?made=`). Visits started before keep theirs.
 * Behind `FieldVisitsChecklist:02`.
 */
export default function ChecklistPage() {
  const { t } = useDesk()
  return (
    <DeskFrame>
      <ScreenGate can={canMaintainFieldVisitChecklist} ns={NS} t={(k) => t(k)} title={t('checklist.title')} subtitle={t('checklist.subtitle')}>
        <Checklist />
      </ScreenGate>
    </DeskFrame>
  )
}

function Checklist() {
  const { t } = useDesk()
  const [params, setParams] = useSearchParams()
  const queryClient = useQueryClient()
  const { off } = useFvAccess()
  const madeId = params.get('made') ?? ''
  const shownParam = params.get('version') ?? ''
  const checklist = useQuery({ queryKey: DESK_KEYS.checklist, queryFn: deskApi.checklist, retry: false })
  const currentId = checklist.data?.version?.versionId ?? ''
  const old = shownParam !== '' && shownParam !== currentId
  const oldVersion = useQuery({ queryKey: DESK_KEYS.checklistVersion(shownParam), queryFn: () => deskApi.checklistVersion(shownParam), retry: false, enabled: old && checklist.isSuccess })
  const set = (next: Record<string, string>) => {
    const p = new URLSearchParams(params)
    for (const [k, v] of Object.entries(next)) (v ? p.set(k, v) : p.delete(k))
    setParams(p, { replace: true })
  }
  const made = (version: FvChecklistVersion | null) => {
    void queryClient.invalidateQueries({ queryKey: DESK_KEYS.checklist })
    if (version) set({ made: version.versionId, version: '' })
  }

  if (off) return <DeskOff />
  if (checklist.isError) return <Failed error={checklist.error} />
  if (!checklist.data) return <Spinner />
  const { version: current, versions } = checklist.data
  const shown = old ? oldVersion.data : current
  const madeVersion = versions.find((v) => v.versionId === madeId) ?? (current?.versionId === madeId ? current : undefined)

  return (
    <div className="flex min-w-0 flex-col gap-4" data-fv-checklist="">
      {madeVersion && (
        <div className="flex flex-wrap items-center gap-2 rounded-md border border-success-border bg-success-050 p-3 text-sm" role="status" data-fv-made={madeVersion.number}>
          <span>{t('checklist.made', { n: fsi(String(madeVersion.number)) })}</span>
          <span className="text-muted-foreground">{t('checklist.madeHint')}</span>
        </div>
      )}
      <ImportPanel base={current} onMade={made} />
      {!current && <p className="rounded-md border border-border p-3 text-sm">{t('checklist.empty')}</p>}
      {old && oldVersion.isError && <Failed error={oldVersion.error} />}
      {old && oldVersion.isPending && !oldVersion.isError && <Spinner />}
      {shown && (
        <VersionPanel
          key={shown.versionId}
          version={shown}
          editable={!old && current !== null}
          onMade={made}
          onCurrent={() => set({ version: '' })}
        />
      )}
      <Panel title={t('checklist.versions')} hint={t('checklist.versionsHint')} data-fv-versions="">
        <ul className="flex min-w-0 flex-col divide-y divide-border text-sm">
          {versionRows(versions, madeId, shown?.versionId ?? '').map(({ version, made: isMade, current: isCurrent, shown: isShown }) => (
            <li key={version.versionId} className={'flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 py-1.5 ' + (isShown ? 'bg-accent' : '')} data-fv-version={version.number}>
              <span className="font-semibold">{t('checklist.version', { n: fsi(String(version.number)) })}</span>
              {isMade && (
                <span data-fv-version-made="">
                  <StatusBadge sev="ok">{t('checklist.madeBadge')}</StatusBadge>
                </span>
              )}
              {isCurrent && <StatusBadge sev="go">{t('checklist.current')}</StatusBadge>}
              <span className="text-muted-foreground">{t(`checklist.source.${SOURCES.has(version.source) ? version.source : 'other'}`)}</span>
              <Ltr>{version.createdBy}</Ltr>
              <Ltr>{version.createdTime.slice(0, 16).replace('T', ' ')}</Ltr>
              {version.note && (
                <bdi className="block min-w-0 basis-full truncate text-xs text-muted-foreground" title={fsi(version.note)}>
                  {version.note}
                </bdi>
              )}
              {!isShown && (
                <Button variant="link" onClick={() => set({ version: version.isCurrent ? '' : version.versionId })} data-fv-version-show={version.number}>
                  {t('checklist.show')}
                </Button>
              )}
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  )
}

type Editing = { kind: 'item'; item: FvChecklistItem | null; sectionKey: string } | { kind: 'section'; section: FvChecklistSection } | null

function VersionPanel({
  version,
  editable,
  onMade,
  onCurrent,
}: {
  version: FvChecklistVersion
  editable: boolean
  onMade: (v: FvChecklistVersion | null) => void
  onCurrent: () => void
}) {
  const { t, lang } = useDesk()
  const [editing, setEditing] = useState<Editing>(null)
  const sections = [...version.sections].sort((a, b) => a.sortOrder - b.sortOrder)
  const done = (v: FvChecklistVersion | null) => {
    setEditing(null)
    onMade(v)
  }
  return (
    <Panel
      title={t('checklist.shown', { n: fsi(String(version.number)) })}
      hint={editable ? t('checklist.shownCurrent') : t('checklist.shownOld')}
      actions={
        !editable && (
          <Button variant="secondary" onClick={onCurrent}>
            {t('checklist.backToCurrent')}
          </Button>
        )
      }
      data-fv-shown={version.number}
    >
      {sections.map((section) => (
        <section key={section.sectionKey} className="flex min-w-0 flex-col gap-1.5 rounded-md border border-border p-2" data-fv-cl-section={section.sectionKey}>
          <header className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">
              <Ltr>{section.sortOrder}</Ltr>
            </span>
            <bdi className={'min-w-0 flex-1 font-semibold ' + (section.isRetired ? 'text-muted-foreground line-through' : '')}>{sectionNameOf(section, lang)}</bdi>
            {section.isRetired && <StatusBadge sev="mute">{t('checklist.retired')}</StatusBadge>}
            {editable && (
              <Button variant="text" onClick={() => setEditing({ kind: 'section', section })} data-fv-cl-edit-section={section.sectionKey}>
                <Pencil className="h-3.5 w-3.5" aria-hidden />
                {t('checklist.editSection')}
              </Button>
            )}
          </header>
          {editing?.kind === 'section' && editing.section.sectionKey === section.sectionKey && (
            <SectionEditor base={version} section={section} onClose={() => setEditing(null)} onMade={done} />
          )}
          <ul className="flex min-w-0 flex-col divide-y divide-border text-sm">
            {[...section.items]
              .sort((a, b) => a.sortOrder - b.sortOrder)
              .map((item) => (
                <li key={item.itemKey} className="flex min-w-0 flex-col gap-1 py-1.5" data-fv-cl-item={item.itemKey}>
                  <div className="flex min-w-0 flex-wrap items-start gap-2">
                    <span className="w-6 shrink-0 text-muted-foreground">
                      <Ltr>{item.sortOrder}</Ltr>
                    </span>
                    <div className={'flex min-w-0 flex-1 flex-col gap-0.5 ' + (item.isRetired ? 'text-muted-foreground line-through' : '')}>
                      <bdi>{wordingOf(item, lang)}</bdi>
                      <bdi className="text-xs text-muted-foreground" lang={lang === 'ar' ? 'en' : 'ar'}>
                        {lang === 'ar' ? item.textEn : item.textAr}
                      </bdi>
                    </div>
                    <span className="flex flex-wrap items-center gap-1">
                      {item.isCompulsory && <StatusBadge sev="warn">{t('item.compulsory')}</StatusBadge>}
                      {item.isRetired && <StatusBadge sev="mute">{t('checklist.retired')}</StatusBadge>}
                      <Levels levels={item.levels} t={t} />
                      {editable && (
                        <Button variant="text" onClick={() => setEditing({ kind: 'item', item, sectionKey: section.sectionKey })} data-fv-cl-edit-item={item.itemKey}>
                          <Pencil className="h-3.5 w-3.5" aria-hidden />
                          {t('checklist.editItem')}
                        </Button>
                      )}
                    </span>
                  </div>
                  {editing?.kind === 'item' && editing.item?.itemKey === item.itemKey && (
                    <ItemEditor base={version} item={item} sectionKey={section.sectionKey} sections={sections} onClose={() => setEditing(null)} onMade={done} />
                  )}
                </li>
              ))}
          </ul>
          {editable && !section.isRetired && (
            <div>
              {editing?.kind === 'item' && editing.item === null && editing.sectionKey === section.sectionKey ? (
                <ItemEditor base={version} item={null} sectionKey={section.sectionKey} sections={sections} onClose={() => setEditing(null)} onMade={done} />
              ) : (
                <Button variant="text" onClick={() => setEditing({ kind: 'item', item: null, sectionKey: section.sectionKey })} data-fv-cl-add-item={section.sectionKey}>
                  <Plus className="h-3.5 w-3.5" aria-hidden />
                  {t('checklist.addItem')}
                </Button>
              )}
            </div>
          )}
        </section>
      ))}
      {editable && <SectionAdd base={version} onMade={done} />}
    </Panel>
  )
}

function Levels({ levels, t }: { levels: string; t: DeskT }) {
  const named = levels.split(';').map((l) => l.trim()).filter(Boolean)
  if (named.length === 0) return <span className="text-xs text-muted-foreground">{t('checklist.everyLevel')}</span>
  return (
    <span className="inline-flex flex-wrap gap-1 text-xs text-muted-foreground">
      {named.map((l) => (
        <LevelText key={l} level={l} />
      ))}
    </span>
  )
}

/** Sends one change; a stale base (another change came first) reloads the checklist and says so. */
function useChange(onMade: (v: FvChecklistVersion | null) => void) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (change: FvChecklistChange) => deskApi.change(change),
    onSuccess: (version) => onMade(version),
    onError: (err) => {
      if (apiErrorCode(err) === 'FV-CL-STALE') void queryClient.invalidateQueries({ queryKey: DESK_KEYS.checklist })
    },
  })
}

function NoteField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { t } = useDesk()
  return (
    <Field label={t('checklist.note')} hint={t('checklist.noteHint')} className="basis-full">
      <Input value={value} maxLength={CL_NOTE_MAX} onChange={(e) => onChange(e.target.value)} className="w-full" />
    </Field>
  )
}

function ItemEditor({
  base,
  item,
  sectionKey,
  sections,
  onClose,
  onMade,
}: {
  base: FvChecklistVersion
  item: FvChecklistItem | null
  sectionKey: string
  sections: FvChecklistSection[]
  onClose: () => void
  onMade: (v: FvChecklistVersion | null) => void
}) {
  const { t, lang } = useDesk()
  const [draft, setDraft] = useState<ItemDraft>(itemDraftOf(item, sectionKey))
  const [note, setNote] = useState('')
  const send = useChange(onMade)
  const change = itemChangeOf(item, draft)
  // English always; an item added needs its Arabic too (an old one imported without it can still be changed).
  const ok = change !== null && draft.textEn.trim() !== '' && (item !== null || draft.textAr.trim() !== '')
  const patch = (p: Partial<ItemDraft>) => setDraft((d) => ({ ...d, ...p }))
  return (
    <form
      className="flex min-w-0 flex-wrap items-end gap-3 rounded-md border border-border bg-accent p-2"
      onSubmit={(e) => {
        e.preventDefault()
        if (ok && change) send.mutate({ baseVersionId: base.versionId, note: note.trim(), item: change })
      }}
      data-fv-item-editor={item?.itemKey ?? 'new'}
    >
      <Field label={t('checklist.textEn')} className="min-w-64 flex-1">
        <Textarea rows={2} dir="ltr" lang="en" maxLength={CL_TEXT_MAX} value={draft.textEn} onChange={(e) => patch({ textEn: e.target.value })} className="w-full" />
      </Field>
      <Field label={t('checklist.textAr')} className="min-w-64 flex-1">
        <Textarea rows={2} dir="rtl" lang="ar" maxLength={CL_TEXT_MAX} value={draft.textAr} onChange={(e) => patch({ textAr: e.target.value })} className="w-full" />
      </Field>
      <Field label={t('checklist.section')}>
        <SectionSelect sections={sections} value={draft.sectionKey} onChange={(v) => patch({ sectionKey: v })} lang={lang} />
      </Field>
      <Field label={t('checklist.order')}>
        <Input type="number" min={1} value={draft.sortOrder ?? ''} onChange={(e) => patch({ sortOrder: e.target.value === '' ? null : Number(e.target.value) })} className="w-20" />
      </Field>
      <label className="flex items-center gap-1.5 text-sm">
        <input type="checkbox" checked={draft.isCompulsory} onChange={(e) => patch({ isCompulsory: e.target.checked })} />
        {t('item.compulsory')}
      </label>
      <fieldset className="flex flex-wrap items-center gap-2 text-sm">
        <legend className="text-xs text-muted-foreground">{t('checklist.levels')}</legend>
        {FV_LEVELS.map((l) => (
          <label key={l} className="flex items-center gap-1">
            <input
              type="checkbox"
              checked={draft.levels.includes(l)}
              onChange={(e) => patch({ levels: e.target.checked ? [...draft.levels, l] : draft.levels.filter((x) => x !== l) })}
            />
            <LevelText level={l} />
          </label>
        ))}
        <span className="text-xs text-muted-foreground">{t('checklist.levelsHint')}</span>
      </fieldset>
      {item && (
        <label className="flex items-center gap-1.5 text-sm">
          <input type="checkbox" checked={draft.isRetired} onChange={(e) => patch({ isRetired: e.target.checked })} />
          {t('checklist.retire')}
        </label>
      )}
      <NoteField value={note} onChange={setNote} />
      {send.isError && <Failed error={send.error} title={t('checklist.changeFailed')} />}
      <div className="flex basis-full flex-wrap gap-2">
        <Button variant="text" onClick={onClose}>
          {t('points.cancel')}
        </Button>
        <Button type="submit" disabled={!ok || send.isPending} data-fv-cl-save="">
          {t('checklist.save')}
        </Button>
        {change === null && item && <span className="text-xs text-muted-foreground">{t('checklist.nothing')}</span>}
      </div>
    </form>
  )
}

function SectionSelect({ sections, value, onChange, lang }: { sections: FvChecklistSection[]; value: string; onChange: (v: string) => void; lang: 'en' | 'ar' }) {
  return (
    <Select value={value} onChange={(e) => onChange(e.target.value)}>
      {sections
        .filter((s) => !s.isRetired || s.sectionKey === value)
        .map((s) => (
          <option key={s.sectionKey} value={s.sectionKey}>
            {fsi(sectionNameOf(s, lang))}
          </option>
        ))}
    </Select>
  )
}

function SectionEditor({
  base,
  section,
  onClose,
  onMade,
}: {
  base: FvChecklistVersion
  section: FvChecklistSection
  onClose: () => void
  onMade: (v: FvChecklistVersion | null) => void
}) {
  const [draft, setDraft] = useState<SectionDraft>(sectionDraftOf(section))
  const [note, setNote] = useState('')
  const send = useChange(onMade)
  const change = sectionChangeOf(section, draft)
  const ok = change !== null && draft.nameEn.trim() !== '' && draft.nameAr.trim() !== ''
  return (
    <SectionForm
      draft={draft}
      setDraft={setDraft}
      note={note}
      setNote={setNote}
      retirable
      ok={ok}
      unchanged={change === null}
      pending={send.isPending}
      error={send.isError ? send.error : null}
      onClose={onClose}
      onSave={() => change && send.mutate({ baseVersionId: base.versionId, note: note.trim(), section: change })}
      marker={section.sectionKey}
    />
  )
}

/** Add a section, at the end of the version in use (before the first version only an import makes one: the server refuses a change with no base). */
function SectionAdd({ base, onMade }: { base: FvChecklistVersion; onMade: (v: FvChecklistVersion | null) => void }) {
  const { t } = useDesk()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<SectionDraft>(sectionDraftOf(null))
  const [note, setNote] = useState('')
  const send = useChange((v) => {
    setOpen(false)
    setDraft(sectionDraftOf(null))
    setNote('')
    onMade(v)
  })
  if (!open)
    return (
      <div>
        <Button variant="secondary" onClick={() => setOpen(true)} data-fv-cl-add-section="">
          <Plus className="h-3.5 w-3.5" aria-hidden />
          {t('checklist.addSection')}
        </Button>
      </div>
    )
  const change = sectionChangeOf(null, draft)
  return (
    <SectionForm
      draft={draft}
      setDraft={setDraft}
      note={note}
      setNote={setNote}
      retirable={false}
      ok={draft.nameEn.trim() !== '' && draft.nameAr.trim() !== ''}
      unchanged={false}
      pending={send.isPending}
      error={send.isError ? send.error : null}
      onClose={() => setOpen(false)}
      onSave={() => change && send.mutate({ baseVersionId: base.versionId, note: note.trim(), section: change })}
      marker="new"
    />
  )
}

function SectionForm({
  draft,
  setDraft,
  note,
  setNote,
  retirable,
  ok,
  unchanged,
  pending,
  error,
  onClose,
  onSave,
  marker,
}: {
  draft: SectionDraft
  setDraft: (f: (d: SectionDraft) => SectionDraft) => void
  note: string
  setNote: (v: string) => void
  retirable: boolean
  ok: boolean
  unchanged: boolean
  pending: boolean
  error: unknown
  onClose: () => void
  onSave: () => void
  marker: string
}) {
  const { t } = useDesk()
  const patch = (p: Partial<SectionDraft>) => setDraft((d) => ({ ...d, ...p }))
  return (
    <form
      className="flex min-w-0 flex-wrap items-end gap-3 rounded-md border border-border bg-accent p-2"
      onSubmit={(e) => {
        e.preventDefault()
        if (ok) onSave()
      }}
      data-fv-section-editor={marker}
    >
      <Field label={t('checklist.nameEn')} className="min-w-56 flex-1">
        <Input dir="ltr" lang="en" maxLength={CL_NAME_MAX} value={draft.nameEn} onChange={(e) => patch({ nameEn: e.target.value })} className="w-full" />
      </Field>
      <Field label={t('checklist.nameAr')} className="min-w-56 flex-1">
        <Input dir="rtl" lang="ar" maxLength={CL_NAME_MAX} value={draft.nameAr} onChange={(e) => patch({ nameAr: e.target.value })} className="w-full" />
      </Field>
      <Field label={t('checklist.order')}>
        <Input type="number" min={1} value={draft.sortOrder ?? ''} onChange={(e) => patch({ sortOrder: e.target.value === '' ? null : Number(e.target.value) })} className="w-20" />
      </Field>
      {retirable && (
        <label className="flex items-center gap-1.5 text-sm">
          <input type="checkbox" checked={draft.isRetired} onChange={(e) => patch({ isRetired: e.target.checked })} />
          {t('checklist.retireSection')}
        </label>
      )}
      <NoteField value={note} onChange={setNote} />
      {error !== null && <Failed error={error} title={t('checklist.changeFailed')} />}
      <div className="flex basis-full flex-wrap gap-2">
        <Button variant="text" onClick={onClose}>
          {t('points.cancel')}
        </Button>
        <Button type="submit" disabled={!ok || pending} data-fv-cl-save="">
          {t('checklist.save')}
        </Button>
        {unchanged && <span className="text-xs text-muted-foreground">{t('checklist.nothing')}</span>}
      </div>
    </form>
  )
}

/** The owner's export: one file makes one version (or none, when it is the checklist already). */
function ImportPanel({ base, onMade }: { base: FvChecklistVersion | null; onMade: (v: FvChecklistVersion | null) => void }) {
  const { t } = useDesk()
  const input = useRef<HTMLInputElement>(null)
  const [result, setResult] = useState<FvChecklistImportResult | null>(null)
  const run = useMutation({
    mutationFn: (file: File) => deskApi.importChecklist(file),
    onSuccess: (r) => {
      setResult(r)
      onMade(r.created ? r.version : null)
    },
  })
  return (
    <Panel
      title={t('checklist.import.title')}
      hint={base ? t('checklist.import.hint') : t('checklist.import.hintFirst')}
      actions={
        <>
          <Button variant="secondary" disabled={run.isPending} onClick={() => input.current?.click()} data-fv-cl-import="">
            <FileUp className="h-3.5 w-3.5" aria-hidden />
            {t('checklist.import.pick')}
          </Button>
          <input
            ref={input}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              setResult(null)
              if (file) run.mutate(file)
            }}
          />
        </>
      }
      data-fv-cl-import-panel=""
    >
      {run.isPending && <Spinner />}
      {run.isError && <Failed error={run.error} title={t('checklist.import.failed')} />}
      {result && (
        <p className="text-sm" role="status" data-fv-cl-imported={result.created ? 'created' : 'same'}>
          {result.created && result.version
            ? t('checklist.import.created', {
                n: fsi(String(result.version.number)),
                sections: fsi(String(result.sections)),
                items: fsi(String(result.items)),
                retired: fsi(String(result.retired)),
                carried: fsi(String(result.carried)),
              })
            : t('checklist.import.same')}
        </p>
      )}
    </Panel>
  )
}
