import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'

import { GUARD_DRAFT_KEY, INSURANCE_RULES_KEY } from '@/core/insurance-rules/api'
import BlankLabel from '@/core/insurance-rules/BlankLabel'
import { folderPaths, folderTree } from '@/core/insurance-rules/folders'
import { ConditionTree } from '@/core/insurance-rules/GuardSentenceView'
import { guardRuleOut } from '@/core/insurance-rules/guard-wire'
import JsonButton from '@/core/insurance-rules/JsonButton'
import { guardEditPath, type GuardRuleset, type Says } from '@/core/insurance-rules/model'
import { fieldsQuery } from '@/core/insurance-rules/registry-api'
import { guardSentence } from '@/core/insurance-rules/sentence'
import { nextGuardId } from '@/core/insurance-rules/guard-edit'
import { blankKey, blankKind, changedValues, fillTemplate, listBlankId, listBlankValue, missingBlanks, parseCodes, valueAt, type BlankValue, type GuardTemplate, type PerListRow } from '@/core/insurance-rules/templates'
import { saysIn } from '@/core/rules/sentence'
import { notify } from '@/core/services/notify'
import Button from '@/core/ui/Button'
import Field, { FIELD_LABEL } from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Modal from '@/core/ui/Modal'
import Select from '@/core/ui/Select'
import { fsi } from '@/core/util/bidi'
import { templatesApi } from './api'

/**
 * "Use this template" (609): the template's blanks, typed by their value (words in English and Arabic, an item
 * list of the ruleset, a number, a code), the folder the rule goes in, and the rule as it will read. Create asks
 * HQ to make the draft rule (`POST …/Templates/{id}/Create`) and opens it in the editor. The new rule is
 * independent: editing it never edits the template.
 */
export default function FillDialog({ template, draft, onClose }: { template: GuardTemplate; draft: GuardRuleset; onClose: () => void }) {
  const { t, i18n } = useTranslation('insurance-templates')
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [values, setValues] = useState<Record<string, BlankValue>>(() =>
    Object.fromEntries(template.blanks.map((b) => [b.path, structuredClone(valueAt(template.rule, b.path) as BlankValue)])),
  )
  const [folder, setFolder] = useState(template.rule.folder)
  const folders = useMemo(() => folderPaths(folderTree(draft.rules)), [draft.rules])
  const missing = missingBlanks(template, values)
  const fields = useQuery(fieldsQuery()).data
  const preview = useMemo(() => guardSentence(fillTemplate(template, values, { id: '' }), draft.lists, fields), [template, values, draft.lists, fields])
  const set = (path: string, v: BlankValue) => setValues((x) => ({ ...x, [path]: v }))

  // HQ adds the rule under the id the client names, to the draft at the revision on screen.
  const ruleId = useMemo(() => nextGuardId(draft.rules), [draft.rules])
  const create = useMutation({
    mutationFn: () => templatesApi.create(template.id, { revision: draft.revision, ruleId, folder: folder.trim(), values: changedValues(template, values) }),
    onSuccess: (next) => {
      queryClient.setQueryData(GUARD_DRAFT_KEY, next)
      void queryClient.invalidateQueries({ queryKey: [...INSURANCE_RULES_KEY, 'guards', 'list'] })
      notify.success(t('fill.created', { id: fsi(ruleId) }))
      navigate(guardEditPath(ruleId))
    },
    onError: (err) => notify.apiError(t('fill.failed'), err, t('fill.failed')),
  })

  return (
    <Modal
      open
      onClose={onClose}
      title={t('fill.title', { name: fsi(saysIn(template.name, i18n.language)) })}
      width="42rem"
      footer={
        <>
          {missing.length > 0 && (
            <span className="me-auto text-xs text-attention-800" data-missing={missing.length}>
              {t('fill.missing', { count: missing.length, n: fsi(String(missing.length)) })}
            </span>
          )}
          <JsonButton
            title={t('fill.json', { id: fsi(ruleId) })}
            value={guardRuleOut(fillTemplate(template, values, { id: ruleId, folder: folder.trim() }))}
            hook="fill"
          />
          <Button variant="text" onClick={onClose} disabled={create.isPending} data-fill-cancel="">
            {t('fill.cancel')}
          </Button>
          <Button variant="primary" onClick={() => create.mutate()} disabled={missing.length > 0 || create.isPending} data-fill-create="">
            {t('fill.create')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3 text-sm" data-fill-dialog={template.id}>
        <p className="text-xs text-muted-foreground">{t('fill.lede')}</p>
        {template.blanks.length === 0 && <p className="text-xs text-muted-foreground">{t('fill.noBlanks')}</p>}
        {template.blanks.map((b) => {
          const kind = blankKind(template, b.path)
          const v = values[b.path]
          const empty = missing.includes(b.path)
          return (
            <div key={b.path} className="flex flex-col gap-1 text-xs" data-blank={b.path} data-blank-kind={kind}>
              {kind === 'says' ? (
                <>
                  <span className={FIELD_LABEL}>
                    <BlankLabel blank={b} />
                  </span>
                  <div className="grid gap-2 md:grid-cols-2">
                    {(['en', 'ar'] as const).map((lang) => (
                      <Input
                        key={lang}
                        dir={lang === 'ar' ? 'rtl' : 'ltr'}
                        lang={lang}
                        placeholder={t(`fill.${lang}`)}
                        value={(v as Says)[lang]}
                        onChange={(e) => set(b.path, { ...(v as Says), [lang]: e.target.value })}
                        aria-invalid={(empty && !(v as Says)[lang].trim()) || undefined}
                        data-input={`${b.path}.${lang}`}
                      />
                    ))}
                  </div>
                </>
              ) : (
                <Field label={<BlankLabel blank={b} />}>
                  {kind === 'perList' ? (
                    <PerListRows
                      rows={v as PerListRow[]}
                      lists={draft.lists.map((l) => ({ id: l.id, name: fsi(saysIn(l.name, i18n.language)) }))}
                      invalid={empty}
                      path={b.path}
                      onChange={(rows) => set(b.path, rows)}
                    />
                  ) : kind === 'codes' ? (
                    <CodesInput codes={Array.isArray(v) ? (v as string[]) : []} invalid={empty} path={b.path} onChange={(codes) => set(b.path, codes)} />
                  ) : kind === 'list' ? (
                    <Select value={listBlankId(b.path, v)} onChange={(e) => set(b.path, listBlankValue(b.path, e.target.value))} aria-invalid={empty || undefined} className="w-64" data-input={b.path}>
                      <option value="">{t('fill.pickList')}</option>
                      {draft.lists.map((l) => (
                        <option key={l.id} value={l.id}>
                          {fsi(saysIn(l.name, i18n.language))}
                        </option>
                      ))}
                    </Select>
                  ) : kind === 'number' ? (
                    <Input
                      type="number"
                      dir="ltr"
                      value={Number.isFinite(v as number) ? (v as number) : ''}
                      onChange={(e) => set(b.path, e.target.value === '' ? Number.NaN : Number(e.target.value))}
                      aria-invalid={empty || undefined}
                      className="w-28 text-end"
                      data-input={b.path}
                    />
                  ) : (
                    <Input dir="ltr" value={String(v ?? '')} onChange={(e) => set(b.path, e.target.value)} aria-invalid={empty || undefined} className="w-64 font-mono" data-input={b.path} />
                  )}
                </Field>
              )}
            </div>
          )
        })}
        <Field label={t('fill.folder')}>
          <Input list="template-folders" value={folder} onChange={(e) => setFolder(e.target.value)} placeholder={t('fill.noFolder')} className="w-80" data-input="folder" />
        </Field>
        <datalist id="template-folders">
          {folders.map((p) => (
            <option key={p} value={p} />
          ))}
        </datalist>
        <section className="rounded-md border border-border/60 bg-muted/40 p-2 text-xs" data-fill-preview="">
          <h3 className="mb-1 font-semibold text-muted-foreground">{t('fill.readsAs')}</h3>
          <ConditionTree nodes={preview.conditions} />
        </section>
      </div>
    </Modal>
  )
}

/**
 * A per-list blank (a supply's `consumedBelowFor` / `eligibleDaysBeforeDueFor`): one row per list, its number as the
 * template states it (a share as 0.9, days as 7). Rows can be changed, added and removed; the blank is filled while every
 * row names a list and a number (`blankIsEmpty`).
 */
function PerListRows({
  rows,
  lists,
  invalid,
  path,
  onChange,
}: {
  rows: PerListRow[]
  lists: { id: string; name: string }[]
  invalid: boolean
  path: string
  onChange: (rows: PerListRow[]) => void
}) {
  const { t } = useTranslation('insurance-templates')
  const setRow = (i: number, patch: Partial<PerListRow>) => onChange(rows.map((r, k) => (k === i ? { ...r, ...patch } : r)))
  const start = rows[0]?.value ?? 0
  return (
    <div className="flex flex-col gap-1" data-per-list-blank={path}>
      {rows.map((r, i) => (
        <span key={i} className="inline-flex items-center gap-2" data-per-list-row={i}>
          <Input
            type="number"
            dir="ltr"
            value={Number.isFinite(r.value) ? r.value : ''}
            onChange={(e) => setRow(i, { value: e.target.value === '' ? Number.NaN : Number(e.target.value) })}
            aria-invalid={(invalid && !Number.isFinite(r.value)) || undefined}
            aria-label={t('fill.perList.value')}
            className="w-28 text-end"
            data-input={`${path}.${i}.value`}
          />
          <span className="text-muted-foreground">{t('fill.perList.for')}</span>
          <Select
            value={r.list}
            onChange={(e) => setRow(i, { list: e.target.value })}
            aria-invalid={(invalid && !String(r.list ?? '').trim()) || undefined}
            aria-label={t('fill.perList.list')}
            className="w-64"
            data-input={`${path}.${i}.list`}
          >
            <option value="">{t('fill.pickList')}</option>
            {r.list && !lists.some((l) => l.id === r.list) && <option value={r.list}>{fsi(r.list)}</option>}
            {lists.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </Select>
          <Button variant="text" onClick={() => onChange(rows.filter((_, k) => k !== i))} data-per-list-remove={i}>
            {t('fill.perList.remove')}
          </Button>
        </span>
      ))}
      <span>
        <Button variant="text" onClick={() => onChange([...rows, { list: '', value: start }])} data-per-list-add="">
          {t('fill.perList.add')}
        </Button>
      </span>
    </div>
  )
}

/**
 * A code-list blank (`audience.stores`, a payer's `anyOf`): the codes typed with commas or spaces between them. The text
 * is kept as typed so a trailing comma survives while the next code is typed; the blank holds the parsed codes.
 */
function CodesInput({ codes, invalid, path, onChange }: { codes: string[]; invalid: boolean; path: string; onChange: (codes: string[]) => void }) {
  const { t } = useTranslation('insurance-templates')
  const [text, setText] = useState(() => codes.join(', '))
  const all = blankKey(path) === 'stores' || blankKey(path) === 'channels'
  return (
    <div className="flex flex-col gap-1">
      <Input
        dir="ltr"
        value={text}
        onChange={(e) => {
          setText(e.target.value)
          onChange(parseCodes(e.target.value))
        }}
        aria-invalid={invalid || undefined}
        className="w-80 font-mono"
        data-input={path}
      />
      <span className="text-muted-foreground" data-codes-hint={path}>
        {t(all ? 'fill.codes.emptyIsAll' : 'fill.codes.hint')}
      </span>
    </div>
  )
}
