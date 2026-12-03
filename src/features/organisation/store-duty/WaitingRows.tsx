import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/core/api'
import Button from '@/core/ui/Button'
import { fsi } from '@/core/util/bidi'
import { draftFromWaiting } from './draft-week'
import { useDutyStore } from './duty-store'
import { Dates, KindPill, Pill, useRefusalText, WaitingForLine } from './ProposalBits'
import { DUTY_PROPOSALS_KEY, storeDutyProposalsApi, waitingQuery } from './proposals-api'
import type { DutyWaitingProposal } from './wire'

/**
 * The store's waiting proposals (oms 1004), drawn dashed beside what is in force: kind, dates, "waiting for <name>,
 * <level> <position>", "moved up" and "overlaps" pills, the weekly hours, Withdraw, and "Start a change from this"
 * (hands the proposal's week to 1003's editor through `duty-store`). From `StoreDutyWeb/Proposals/Waiting`. Mounted by
 * `StoreTab` beside the rosters table; renders nothing while there is nothing waiting.
 *
 * A block of its own (not `<tr>`s), so it may sit beside or above the rosters `<table>`, never inside its `<tbody>`.
 * Withdraw is for the proposer only; the server answers `DutyNotProposer` to anyone else.
 */
export interface WaitingRowsProps {
  storeCode: string
}

export default function WaitingRows({ storeCode }: WaitingRowsProps) {
  const { t } = useTranslation('store-duty')
  const waiting = useQuery(waitingQuery(storeCode))
  if (waiting.isError) return <p className="text-xs text-danger-800"><bdi>{apiErrorMessage(waiting.error, t('propose.waiting.loadFailed'))}</bdi></p>
  if (!waiting.data || waiting.data.length === 0) return null
  return (
    <ul className="flex flex-col gap-1.5" data-waiting-rows={storeCode}>
      {waiting.data.map((p) => (
        <WaitingRow key={p.proposalId} p={p} storeCode={storeCode} />
      ))}
    </ul>
  )
}

function WaitingRow({ p, storeCode }: { p: DutyWaitingProposal; storeCode: string }) {
  const { t } = useTranslation('store-duty')
  const client = useQueryClient()
  const refusalText = useRefusalText()
  const setDraft = useDutyStore((s) => s.setDraft)
  const setStoreCode = useDutyStore((s) => s.setStoreCode)
  const withdraw = useMutation({
    mutationFn: () => storeDutyProposalsApi.withdraw(p.proposalId),
    onSuccess: () => {
      toast.success(t('propose.waiting.withdrawn'))
      void client.invalidateQueries({ queryKey: DUTY_PROPOSALS_KEY })
    },
    onError: (err) => {
      toast.error(refusalText(err))
      void client.invalidateQueries({ queryKey: DUTY_PROPOSALS_KEY })
    },
  })
  const movedUp = p.step?.stateCode === 'MOVED_UP' || p.step?.capacity === 'MOVED_UP'
  return (
    <li
      className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-dashed border-post-border bg-post-050 px-3 py-2 text-xs"
      data-waiting-proposal={p.proposalId}
    >
      <KindPill kind={p.kindCode} dashed />
      <Pill tone="post">{t('propose.waiting.badge')}</Pill>
      <span className="font-medium">
        <Dates from={p.fromDate} to={p.toDate} />
      </span>
      {p.step && <WaitingForLine step={p.step} />}
      {movedUp && <Pill tone="attention">{t('propose.waiting.movedUp')}</Pill>}
      {p.overlapsProposalIds.length > 0 && <Pill tone="attention">{t('propose.waiting.overlaps')}</Pill>}
      {p.proposedBy !== '' && <span className="text-muted-foreground">{t('propose.waiting.proposedBy', { name: fsi(p.proposedBy) })}</span>}
      {p.note !== '' && (
        <span className="text-muted-foreground">
          <bdi>{p.note}</bdi>
        </span>
      )}
      <span className="ms-auto flex gap-1.5">
        <Button
          variant="text"
          onClick={() => {
            setStoreCode(storeCode)
            setDraft(draftFromWaiting(p))
          }}
          data-start-from={p.proposalId}
        >
          {t('propose.waiting.startFrom')}
        </Button>
        <Button variant="danger-outlined" disabled={withdraw.isPending} onClick={() => withdraw.mutate()} data-withdraw={p.proposalId}>
          {t('propose.waiting.withdraw')}
        </Button>
      </span>
    </li>
  )
}
