import { useCallback, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { CheckCircle2, Loader2, Save } from 'lucide-react'
import Button from '@/core/ui/Button'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import { useUrlQuery } from '@/core/ui/use-url-query'
import { canManageWasfatyStores } from '@/core/wasfaty/access'
import { loginFromParams, loginToParams } from '@/core/wasfaty/login'
import LoginPasswordField from '@/core/wasfaty/LoginPasswordField'
import LoginRefusal from '@/core/wasfaty/LoginRefusal'
import ReferenceSearch from '@/core/wasfaty/ReferenceSearch'
import type { WasfatyStoreLogin } from '@/core/models/wasfaty-login'
import { storeLoginKey, wasfatyStoresApi } from './api'

const NS = 'wasfaty-stores'

/**
 * **Wasfaty stores** (oms 1068; BackOffice spec 5005, door 5013 `GET/PUT WasfatyWeb/Stores/{storeCode}`): enter a store
 * code (or a NUPCO virtual EPHP licence) and see its Wasfaty user name, sender id and whether a password is set; save it.
 * 🔑 The password never shows (`LoginPasswordField`): blank keeps the stored one. Server refusals show inline. The code
 * lives in the address (`?code=`).
 *
 * The WPF `WasfatyStore` screen's grant (`canManageWasfatyStores`). The gate hides; the door refuses.
 */
export default function WasfatyStorePage() {
  const { t } = useTranslation(NS)
  return (
    <ScreenGate can={canManageWasfatyStores} ns={NS} title={t('title')} subtitle={t('subtitle')}>
      <WasfatyStoreBody />
    </ScreenGate>
  )
}

function WasfatyStoreBody() {
  const { t } = useTranslation(NS)
  const { query: address, update } = useUrlQuery(loginFromParams, loginToParams)
  const code = address.code

  const login = useQuery({
    queryKey: storeLoginKey(code),
    queryFn: () => wasfatyStoresApi.read(code),
    enabled: code !== '',
    retry: false,
    // A refusal (unknown store) stays on screen until the operator asks again (Open): no silent re-ask on mount.
    retryOnMount: false,
  })

  const onSearch = useCallback(
    (next: string) => {
      if (next === code) void login.refetch()
      else update(() => ({ code: next }))
    },
    [code, login, update],
  )

  const box = 'rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground'
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <ReferenceSearch ns={NS} reference={code} onSearch={onSearch} testId="store-login-search" />
      {code === '' ? (
        <p className={box} data-login-state="idle">
          {t('lookup.prompt')}
        </p>
      ) : login.status === 'error' ? (
        <div data-login-state="refused">
          <LoginRefusal error={login.error} ns={NS} titleKey="refusal.readTitle" />
        </div>
      ) : login.status === 'pending' ? (
        <p className="flex items-center gap-2 text-xs text-muted-foreground" role="status" data-login-state="reading">
          <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
          {t('lookup.reading')}
        </p>
      ) : (
        // Keyed by the code: another store starts a fresh form (and an empty password), never the last one's draft.
        <StoreLoginForm key={code} code={code} login={login.data} />
      )}
    </div>
  )
}

function StoreLoginForm({ code, login }: { code: string; login: WasfatyStoreLogin }) {
  const { t } = useTranslation(NS)
  const client = useQueryClient()
  const [userName, setUserName] = useState(login.userName)
  const [senderId, setSenderId] = useState(login.senderId)
  // 🔑 Never seeded from the answer: there is nothing to seed it with, and there never will be.
  const [password, setPassword] = useState('')

  const save = useMutation({
    mutationFn: () => wasfatyStoresApi.save(code, { userName, senderId, password }),
    onSuccess: (fresh) => {
      client.setQueryData(storeLoginKey(code), fresh)
      setUserName(fresh.userName)
      setSenderId(fresh.senderId)
      setPassword('')
    },
  })

  function submit(e: FormEvent) {
    e.preventDefault()
    save.mutate()
  }

  return (
    <form
      onSubmit={submit}
      className="flex flex-col gap-3 rounded-lg border border-border/60 bg-card p-4"
      data-login-state="found"
      data-testid="store-login-form"
    >
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted-foreground">{t('form.store')}</span>
        <span className="font-mono font-medium">
          <Ltr>{login.storeCode || code}</Ltr>
        </span>
      </div>
      {!login.exists && (
        <p className="text-xs text-muted-foreground" data-testid="store-login-new">
          {t('form.newRow')}
        </p>
      )}
      <div className="flex flex-wrap items-start gap-3">
        <Field label={t('form.userName')} className="w-72">
          <Input value={userName} onChange={(e) => setUserName(e.target.value)} dir="ltr" autoComplete="off" data-testid="store-login-user" />
        </Field>
        <Field label={t('form.senderId')} className="w-60">
          <Input value={senderId} onChange={(e) => setSenderId(e.target.value)} dir="ltr" autoComplete="off" data-testid="store-login-sender" />
        </Field>
        <LoginPasswordField ns={NS} value={password} onChange={setPassword} passwordSet={login.passwordSet} testId="store-login-password" />
      </div>
      {save.isError && <LoginRefusal error={save.error} ns={NS} />}
      <div className="flex flex-wrap items-center justify-end gap-3">
        {save.isSuccess && (
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground" role="status" data-testid="store-login-saved">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
            {t('form.saved')}
          </span>
        )}
        <Button type="submit" variant="primary" disabled={save.isPending} data-testid="store-login-save">
          <Save className="h-3.5 w-3.5" aria-hidden />
          {t('form.save')}
        </Button>
      </div>
    </form>
  )
}
