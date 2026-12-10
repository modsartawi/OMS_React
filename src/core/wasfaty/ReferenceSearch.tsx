import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Search } from 'lucide-react'
import Button from '@/core/ui/Button'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'

/**
 * The one box a Wasfaty look-up starts from (oms 1066): type a reference, press Search. The draft follows the address
 * (`reference`, e.g. Back or a pasted link); Search hands the trimmed reference up — the page writes it to the address,
 * or asks the door again when it is the same one. Copy is the page's (`ns`, keys `search.*`).
 */
export default function ReferenceSearch({
  ns,
  reference,
  onSearch,
  testId,
  submitKey = 'search.submit',
}: {
  ns: string
  reference: string
  onSearch: (reference: string) => void
  testId: string
  /** The button's words (oms 1084: New says Check). */
  submitKey?: string
}) {
  const { t } = useTranslation(ns)
  const [draft, setDraft] = useState(reference)
  useEffect(() => setDraft(reference), [reference])

  function submit(e: FormEvent) {
    e.preventDefault()
    const next = draft.trim()
    if (next) onSearch(next)
  }

  return (
    <form
      role="search"
      aria-label={t('search.label')}
      onSubmit={submit}
      className="flex flex-wrap items-end gap-2 rounded-lg border border-border/60 bg-card p-3"
      data-testid={testId}
    >
      <Field label={t('search.box')} hint={t('search.hint')} className="w-80">
        <Input value={draft} onChange={(e) => setDraft(e.target.value)} dir="ltr" type="search" autoFocus data-testid={`${testId}-ref`} />
      </Field>
      <Button type="submit" variant="primary" disabled={!draft.trim()} data-testid={`${testId}-submit`}>
        <Search className="h-3.5 w-3.5" aria-hidden />
        {t(submitKey)}
      </Button>
    </form>
  )
}
