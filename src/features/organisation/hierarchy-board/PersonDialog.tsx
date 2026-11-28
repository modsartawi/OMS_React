import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import Button from '@/core/ui/Button'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import { formatPair } from '@/core/util/bidi'
import { useDebounced } from '@/core/util/use-debounced'
import ActionDialog, { NameFields } from './ActionDialog'
import Pill from './Pill'
import { ORG_DOORS } from './api'
import { storedEmail, type DialogCtx } from './dialog-ctx'
import { editContacts, latinNameProblem, type TypedContacts } from './dialog-form'
import { employeesQuery } from './queries'
import type { OrgBoardPerson, OrgEmployeeMatch } from './wire'

interface PersonForm {
  employeeNumber: string
  nameEn: string
  nameAr: string
  jobTitle: string
}

/** A Ua display name becomes the English name only when it already meets the Latin, 30-character rule. */
const englishFrom = (displayName: string) => (latinNameProblem(displayName) === null ? displayName.trim() : '')

/**
 * Add a person (`People`, picked from the Ua employees: `OrgNotAUaEmployee` otherwise) or edit one (`People/Edit`) —
 * ticket 1002. Neither door takes a date or a note: in force at once. The English name is Latin and at most 30
 * characters. 🚩 The People read carries no email or mobile and the edit door overwrites both (blank clears), so an edit
 * never sends a blank for a field the user did not touch: it resends the email the board carries for the person, else
 * the Ua employee's, and the Ua phone for the mobile (`editContacts`). Save waits for that Ua read.
 */
export default function PersonDialog({ ctx, person, onClose }: { ctx: DialogCtx; person?: OrgBoardPerson; onClose: () => void }) {
  const { t } = useTranslation('hierarchy-board')
  const [form, setForm] = useState<PersonForm>({
    employeeNumber: person?.employeeNumber ?? '',
    nameEn: person?.nameEn ?? '',
    nameAr: person?.nameAr ?? '',
    jobTitle: person?.jobTitle ?? '',
  })
  // Add: typed from the start (blank until an employee is picked). Edit: null = untouched, resend what is known.
  const [contacts, setContacts] = useState<TypedContacts>(person ? { email: null, mobile: null } : { email: '', mobile: '' })
  const [search, setSearch] = useState('')
  const term = useDebounced(search.trim(), 300)
  const matches = useQuery({ ...employeesQuery(term), enabled: !person && term.length >= 2 })
  const uaOfPerson = useQuery({ ...employeesQuery(person?.employeeNumber ?? ''), enabled: !!person?.employeeNumber })
  const ua = uaOfPerson.data?.find((e) => e.employeeNumber === person?.employeeNumber) ?? null
  const shown = editContacts(contacts, person ? storedEmail(ctx.roots, person.personId) : null, person ? ua : null)
  const set = (patch: Partial<PersonForm>) => setForm((f) => ({ ...f, ...patch }))
  const pick = (e: OrgEmployeeMatch) => {
    set({ employeeNumber: e.employeeNumber, nameEn: englishFrom(e.displayName) })
    setContacts({ email: e.email ?? '', mobile: e.phone ?? '' })
  }
  const ready = !!form.employeeNumber && latinNameProblem(form.nameEn) === null && !(person?.employeeNumber && uaOfPerson.isPending)
  const fields = { nameEn: form.nameEn.trim(), nameAr: form.nameAr.trim(), ...shown, jobTitle: form.jobTitle.trim() }

  return (
    <ActionDialog
      hook={person ? 'editPerson' : 'addPerson'}
      title={person ? t('dialog.person.titleEdit') : t('dialog.person.titleAdd')}
      door={person ? ORG_DOORS.editPerson : ORG_DOORS.addPerson}
      dated={false}
      annotated={false}
      defaultDate={ctx.defaultDate}
      today={ctx.today}
      blocked={!ready}
      body={() => (person ? { personId: person.personId, ...fields } : { employeeNumber: form.employeeNumber, ...fields })}
      onClose={onClose}
    >
      {!person && (
        <div className="flex flex-col gap-1">
          <Field label={t('dialog.person.employee')}>
            <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('dialog.person.search')} data-employee-search="" />
          </Field>
          {matches.data && (
            <ul className="flex max-h-40 flex-col gap-0.5 overflow-auto rounded-md border border-border p-1 text-xs" data-employee-matches="">
              {matches.data.length === 0 && <li className="p-1 text-muted-foreground">{t('dialog.person.none')}</li>}
              {matches.data.map((e) => (
                <li key={e.employeeNumber} className="flex items-center gap-1">
                  <Button
                    variant="text"
                    disabled={e.inRecord}
                    onClick={() => pick(e)}
                    className="justify-start px-1"
                    data-employee={e.employeeNumber}
                    aria-pressed={form.employeeNumber === e.employeeNumber}
                  >
                    <Ltr>{formatPair(e.employeeNumber, e.displayName)}</Ltr>
                  </Button>
                  {e.inRecord && <Pill tone="mute">{t('dialog.person.inRecord')}</Pill>}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {form.employeeNumber && (
        <p className="text-sm" data-person-employee={form.employeeNumber}>
          <span className="text-muted-foreground">{t('dialog.person.picked')}</span>{' '}
          <span className="font-mono">
            <Ltr>{form.employeeNumber}</Ltr>
          </span>
        </p>
      )}
      <NameFields nameEn={form.nameEn} nameAr={form.nameAr} onChange={set} />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Field label={t('dialog.person.email')}>
          <Input type="email" dir="ltr" value={contacts.email ?? shown.email} maxLength={255} onChange={(e) => setContacts((c) => ({ ...c, email: e.target.value }))} />
        </Field>
        <Field label={t('dialog.person.mobile')}>
          <Input type="tel" dir="ltr" value={contacts.mobile ?? shown.mobile} maxLength={30} onChange={(e) => setContacts((c) => ({ ...c, mobile: e.target.value }))} />
        </Field>
        <Field label={t('dialog.person.jobTitle')}>
          <Input dir="auto" value={form.jobTitle} maxLength={100} onChange={(e) => set({ jobTitle: e.target.value })} />
        </Field>
      </div>
      {person && <p className="text-xs text-muted-foreground">{t('dialog.person.overwriteHint')}</p>}
    </ActionDialog>
  )
}
