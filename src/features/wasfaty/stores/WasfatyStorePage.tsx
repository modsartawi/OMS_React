import { useCallback, useState, type FormEvent } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { ArrowLeft, CheckCircle2, Loader2, Save, Trash2, Upload } from 'lucide-react'
import Button from '@/core/ui/Button'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import { useUrlQuery } from '@/core/ui/use-url-query'
import { canManageWasfatyStores } from '@/core/wasfaty/access'
import { loginFromParams, loginHref, loginToParams, loginView, type LoginAddress } from '@/core/wasfaty/login'
import LoginDeleteDialog from '@/core/wasfaty/LoginDeleteDialog'
import LoginList, { type LoginListColumn } from '@/core/wasfaty/LoginList'
import { LoginUpload } from '@/core/wasfaty/LoginUploadPanel'
import LoginPasswordField from '@/core/wasfaty/LoginPasswordField'
import LoginRefusal from '@/core/wasfaty/LoginRefusal'
import ReferenceSearch from '@/core/wasfaty/ReferenceSearch'
import { useLoginExport } from '@/core/wasfaty/use-login-export'
import type { WasfatyStoreLogin, WasfatyStoreLoginRow } from '@/core/models/wasfaty-login'
import {
  STORE_LOGIN_KEYS,
  STORE_LOGIN_LIST_KEY,
  STORE_UPLOAD_COLUMNS,
  storeLoginDeleted,
  storeLoginGone,
  storeLoginKey,
  storeLoginListKey,
  wasfatyStoresApi,
} from './api'

const NS = 'wasfaty-stores'

/**
 * **Wasfaty stores** (oms 1068; BackOffice spec 5005, door 5013 `GET/PUT WasfatyWeb/Stores/{storeCode}`): enter a store
 * code (or a NUPCO virtual EPHP licence) and see its Wasfaty user name, sender id and whether a password is set; save it.
 * 🔑 The password never shows (`LoginPasswordField`): blank keeps the stored one. Server refusals show inline. The code
 * lives in the address (`?code=`).
 *
 * Oms 1084 (BackOffice spec 5059, door 5062): the page OPENS ON THE LIST of store logins (`?q=&page=`) with New and
 * Export to Excel; a row opens its form, New opens the code box (`?new=1`, Check) — and with no stored password the hint
 * says it is required.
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
  const { query: address, update } = useUrlQuery(loginFromParams, loginToParams)
  const view = loginView(address)
  return view === 'list' ? <StoreLoginList address={address} update={update} /> : <StoreLoginEditor address={address} update={update} />
}

type Update = (change: (prev: LoginAddress) => LoginAddress) => void

const storeColumns: readonly LoginListColumn<WasfatyStoreLoginRow>[] = [
  { key: 'storeCode', cell: (r) => <Ltr>{r.storeCode}</Ltr> },
  { key: 'storeName', cell: (r) => <bdi>{r.storeName}</bdi> },
  { key: 'userName', cell: (r) => <Ltr>{r.userName}</Ltr> },
  { key: 'senderId', cell: (r) => <Ltr>{r.senderId}</Ltr> },
]

/** Oms 1086: the page's upload doors (BackOffice 5064). */
const UPLOAD_DOOR = {
  preview: (file: File) => wasfatyStoresApi.previewUpload(file),
  apply: (file: File, sha256: string) => wasfatyStoresApi.applyUpload(file, sha256),
  template: () => wasfatyStoresApi.uploadTemplate(),
}

/** Oms 1084: the page opens on every store login (BackOffice 5062), filtered and paged in the address. */
function StoreLoginList({ address, update }: { address: LoginAddress; update: Update }) {
  const { filter, page } = address
  const list = useQuery({
    queryKey: storeLoginListKey(filter, page),
    queryFn: () => wasfatyStoresApi.list(filter, page),
    retry: false,
    placeholderData: keepPreviousData,
  })
  const fetchFile = useCallback(() => wasfatyStoresApi.exportList(filter), [filter])
  const { onExport, exporting } = useLoginExport(NS, fetchFile)
  const { t } = useTranslation(NS)
  // Oms 1086: Upload opens a panel above the list; the picked file stays in its memory, never in the address.
  const [uploading, setUploading] = useState(false)

  const onPage = useCallback((next: number) => update((prev) => ({ ...prev, page: next })), [update])

  const onFilter = (next: string) => {
    // The same filter leaves the address as it is, so nothing would refetch: ask the door again.
    if (next === filter && page === 1) void list.refetch()
    else update((prev) => ({ ...prev, filter: next, page: 1 }))
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      {uploading && (
        <LoginUpload
          ns={NS}
          testId="store-upload"
          door={UPLOAD_DOOR}
          columns={STORE_UPLOAD_COLUMNS}
          cacheKeys={STORE_LOGIN_KEYS}
          refusedFileBase="wasfaty-store-logins-refused"
          onClose={() => setUploading(false)}
        />
      )}
      <LoginList
        ns={NS}
        testId="store-logins"
        filter={filter}
        list={list}
        columns={storeColumns}
        codeOf={(r) => r.storeCode}
        hrefOf={(r) => loginHref({ ...address, code: r.storeCode, isNew: false })}
        passwordSetOf={(r) => r.passwordSet}
        onFilter={onFilter}
        onPage={onPage}
        onNew={() => update((prev) => ({ ...prev, code: '', isNew: true }))}
        onExport={onExport}
        exporting={exporting}
        actions={
          <Button variant="secondary" onClick={() => setUploading(true)} disabled={uploading} data-testid="store-upload-open">
            <Upload className="h-3.5 w-3.5" aria-hidden />
            {t('upload.open')}
          </Button>
        }
      />
    </div>
  )
}

/** One store's login (oms 1068), opened from a row or from New (oms 1084: type the code, Check). */
function StoreLoginEditor({ address, update }: { address: LoginAddress; update: Update }) {
  const { t } = useTranslation(NS)
  const client = useQueryClient()
  const { code, isNew } = address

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
      else update((prev) => ({ ...prev, code: next }))
    },
    [code, login, update],
  )

  // Review of spec 5059: New + Check that finds an EXISTING login is that login, not "New": its heading and button say so.
  const showsNew = isNew && login.data?.exists !== true

  const box = 'rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground'
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <Link
          to={loginHref({ ...address, code: '', isNew: false })}
          className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
          data-testid="store-logins-back"
        >
          <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden />
          {t('list.back')}
        </Link>
        {showsNew && <h2 className="text-sm font-semibold">{t('new.title')}</h2>}
      </div>
      <ReferenceSearch
        ns={NS}
        reference={code}
        onSearch={onSearch}
        testId="store-login-search"
        submitKey={showsNew ? 'new.check' : 'search.submit'}
      />
      {code === '' ? (
        <p className={box} data-login-state={isNew ? 'new' : 'idle'}>
          {isNew ? t('new.prompt') : t('lookup.prompt')}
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
        <StoreLoginForm
          key={code}
          code={code}
          login={login.data}
          onSaved={() => void client.invalidateQueries({ queryKey: STORE_LOGIN_LIST_KEY })}
          onDeleted={(deletedCode) => {
            // Back to the same list, asked again, with a "Deleted" toast (oms 1085); the login's reads are forgotten under
            // the code it was opened by and the code the door answered.
            update((prev) => ({ ...prev, code: '', isNew: false }))
            storeLoginDeleted(client, [code, deletedCode], t('delete.done'))
          }}
          onGone={() => {
            // Someone else deleted it (WFL-00006): it is gone either way — back to the list, saying so.
            update((prev) => ({ ...prev, code: '', isNew: false }))
            storeLoginGone(client, code, t('refusal.WFL-00006'))
          }}
        />
      )}
    </div>
  )
}

function StoreLoginForm({
  code,
  login,
  onSaved,
  onDeleted,
  onGone,
}: {
  code: string
  login: WasfatyStoreLogin
  onSaved: () => void
  onDeleted: (deletedCode: string) => void
  onGone: () => void
}) {
  const { t } = useTranslation(NS)
  const client = useQueryClient()
  const [userName, setUserName] = useState(login.userName)
  const [senderId, setSenderId] = useState(login.senderId)
  // 🔑 Never seeded from the answer: there is nothing to seed it with, and there never will be.
  const [password, setPassword] = useState('')
  const [deleting, setDeleting] = useState(false)

  const save = useMutation({
    mutationFn: () => wasfatyStoresApi.save(code, { userName, senderId, password }),
    onSuccess: (fresh) => {
      client.setQueryData(storeLoginKey(code), fresh)
      setUserName(fresh.userName)
      setSenderId(fresh.senderId)
      setPassword('')
      // The list shows the new / changed login when the operator goes back to it.
      onSaved()
    },
  })

  function submit(e: FormEvent) {
    e.preventDefault()
    save.mutate()
  }

  return (
    <>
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
          {login.exists && (
            // Oms 1085: only a login that exists can be deleted; the dialog asks for the code again.
            <Button variant="danger" onClick={() => setDeleting(true)} disabled={save.isPending} data-testid="store-login-delete">
              <Trash2 className="h-3.5 w-3.5" aria-hidden />
              {t('delete.open')}
            </Button>
          )}
          <Button type="submit" variant="primary" disabled={save.isPending} data-testid="store-login-save">
            <Save className="h-3.5 w-3.5" aria-hidden />
            {t('form.save')}
          </Button>
        </div>
      </form>
      {login.exists && (
        <LoginDeleteDialog
          ns={NS}
          code={code}
          open={deleting}
          testId="store-login-delete"
          onClose={() => setDeleting(false)}
          onDelete={(typed) => wasfatyStoresApi.delete(code, typed)}
          onDeleted={(deletedCode) => {
            setDeleting(false)
            onDeleted(deletedCode)
          }}
          onGone={() => {
            setDeleting(false)
            onGone()
          }}
        />
      )}
    </>
  )
}
