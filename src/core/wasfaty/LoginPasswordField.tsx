import { useTranslation } from 'react-i18next'
import { KeyRound } from 'lucide-react'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'

/**
 * The password of a Wasfaty login (oms 1068, BackOffice 5013). 🔑 The password never shows: the door never sends it, the
 * field is NEVER pre-filled (the page starts it at `''` and clears it after a save), the browser is told not to fill it
 * from a saved login (`autoComplete="new-password"`), and all the page says about the stored one is "set" / "not set".
 * Blank = keep the stored password (the hint says so); with none stored the hint says it is required (oms 1084: never
 * "leave blank" for a new login). Copy is the page's (`ns`, keys `form.password*`).
 */
export default function LoginPasswordField({
  ns,
  value,
  onChange,
  passwordSet,
  testId,
}: {
  ns: string
  value: string
  onChange: (value: string) => void
  passwordSet: boolean
  testId: string
}) {
  const { t } = useTranslation(ns)
  return (
    <div className="flex flex-col gap-1">
      {/* Oms 1084: with no stored password there is nothing to keep — blank is refused, so the hint says it is required. */}
      <Field label={t('form.password')} hint={passwordSet ? t('form.passwordHint') : t('form.passwordRequired')} className="w-72">
        <Input
          type="password"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete="new-password"
          dir="ltr"
          data-testid={testId}
        />
      </Field>
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground" data-password-set={passwordSet ? 'true' : 'false'}>
        <KeyRound className="h-3.5 w-3.5" aria-hidden />
        {passwordSet ? t('form.passwordSet') : t('form.passwordNotSet')}
      </p>
    </div>
  )
}
