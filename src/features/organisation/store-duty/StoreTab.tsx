import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/core/api'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import DecisionHistory from './DecisionHistory'
import DirectWriteDialog from './DirectWriteDialog'
import EndRosterDialog from './EndRosterDialog'
import ProposeButton from './ProposeButton'
import ResultingHours from './ResultingHours'
import RostersTable from './RostersTable'
import StoreHeader from './StoreHeader'
import StoreList from './StoreList'
import WeekEditor from './WeekEditor'
import { hoursQuery, storeDutyApi } from './api'
import { useDutyStore, type DutyDraftWeek } from './duty-store'
import { dayOf } from './resulting-hours'
import type { DutyTabProps } from './tab-props'
import { draftFromHours, keepHeldStaffing, sameWeek } from './week'
import type { DutyRosterRow } from './wire'

/**
 * The Store tab (oms 1003): the store list beside one long store page — header, rosters, the week editor with
 * staffing and live checks, the resulting hours, and the picked roster's decision history. The duty administrator
 * also writes directly and ends rosters.
 *
 * The editor's week lives in `duty-store.draft` (with `duty-store.storeCode`), so 1004's "Open the draft" and its
 * propose button read and write the same week. The three 1004 SLOTS stay mounted here: `<WaitingRows>` inside the
 * rosters table (`RostersTable`), `<ProposeButton>` in the week editor's footer, `<PreviewToggle>` beside the resulting
 * hours (`ResultingHours`).
 */
export default function StoreTab({ storeCode, isAdmin, navigate }: DutyTabProps) {
  return (
    <section className="grid min-h-0 gap-4 lg:grid-cols-[16rem_minmax(0,1fr)]" data-duty-tab="store">
      <div className="lg:sticky lg:top-0 lg:max-h-[calc(100vh-10rem)]">
        <StoreList storeCode={storeCode} onPick={(store) => navigate({ store })} />
      </div>
      {storeCode === null ? <NoStore /> : <StorePage key={storeCode} storeCode={storeCode} isAdmin={isAdmin} />}
    </section>
  )
}

function NoStore() {
  const { t } = useTranslation('store-duty')
  return (
    <div className="flex flex-col gap-1" data-no-store="">
      <h2 className="text-base font-semibold">{t('store.title')}</h2>
      <p className="text-sm text-muted-foreground">{t('store.pickOne')}</p>
    </div>
  )
}

function StorePage({ storeCode, isAdmin }: { storeCode: string; isAdmin: boolean }) {
  const { t } = useTranslation('store-duty')
  const hours = useQuery(hoursQuery(storeCode))
  const draftStore = useDutyStore((s) => s.storeCode)
  const storedDraft = useDutyStore((s) => s.draft)
  const setDraft = useDutyStore((s) => s.setDraft)
  const setStoreCode = useDutyStore((s) => s.setStoreCode)
  const clearDraft = useDutyStore((s) => s.clearDraft)
  const [historyId, setHistoryId] = useState<string | null>(null)
  const [ending, setEnding] = useState<DutyRosterRow | null>(null)
  const [writing, setWriting] = useState(false)

  // A draft made for another store does not follow the user to this one.
  useEffect(() => {
    if (draftStore !== storeCode) {
      if (storedDraft !== null) clearDraft()
      setStoreCode(storeCode)
    }
  }, [draftStore, storeCode, storedDraft, clearDraft, setStoreCode])

  const base = draftFromHours(hours.data ?? null)
  const draft = draftStore === storeCode ? storedDraft : null
  const week = draft ?? base
  const changed =
    draft !== null &&
    (draft.hint !== null ||
      draft.basedOnRosterId !== base.basedOnRosterId ||
      !sameWeek(draft.days, base.days) ||
      JSON.stringify(draft.staffing) !== JSON.stringify(base.staffing))

  // 1004's "Start a change from this" hands a waiting proposal's week with no staffing (the wire carries none, hint
  // WAITING): the editor keeps the staffing it held before the handover.
  const held = useRef(week.staffing)
  useEffect(() => {
    const kept = draft ? keepHeldStaffing(draft, held.current) : null
    if (kept) setDraft(kept)
    else held.current = week.staffing
  }, [draft, week.staffing, setDraft])

  const edit = (next: DutyDraftWeek) => {
    setStoreCode(storeCode)
    setDraft(next)
  }

  const startFrom = async (row: DutyRosterRow) => {
    try {
      const h = await storeDutyApi.hours(storeCode, dayOf(row.fromDate))
      if (!h || h.rosterId !== row.rosterId) {
        toast.error(t('store.rosters.startFailed'))
        return
      }
      edit(draftFromHours(h))
      document.querySelector('[data-week-editor]')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    } catch (err) {
      toast.error(apiErrorMessage(err, t('store.rosters.startFailed')))
    }
  }

  return (
    <div className="flex min-w-0 flex-col gap-6" data-store-page={storeCode}>
      <StoreHeader storeCode={storeCode} />
      <RostersTable
        storeCode={storeCode}
        isAdmin={isAdmin}
        historyId={historyId}
        onHistory={(id) => setHistoryId(id === historyId ? null : id)}
        onStartFrom={(row) => void startFrom(row)}
        onEnd={setEnding}
      />
      {hours.isError && <ErrorBanner message={apiErrorMessage(hours.error, t('week.loadFailed'))} />}
      {hours.isSuccess || draft ? (
        <WeekEditor
          week={week}
          onChange={edit}
          changed={changed}
          onReset={clearDraft}
          footer={(blocked) => (
            <>
              <ProposeButton storeCode={storeCode} draft={draft} />
              {isAdmin && (
                <Button onClick={() => setWriting(true)} disabled={blocked} data-write-direct="">
                  {t('store.write.open')}
                </Button>
              )}
            </>
          )}
        />
      ) : (
        hours.isPending && <p className="text-xs text-muted-foreground">{t('week.loading')}</p>
      )}
      <ResultingHours storeCode={storeCode} />
      <DecisionHistory rosterId={historyId} />
      {writing && (
        <DirectWriteDialog
          storeCode={storeCode}
          week={week}
          onClose={() => setWriting(false)}
          onWritten={() => {
            setWriting(false)
            clearDraft()
          }}
        />
      )}
      {ending && <EndRosterDialog storeCode={storeCode} roster={ending} onClose={() => setEnding(null)} />}
    </div>
  )
}
