import { useCallback, useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { FvVisit } from '@/core/models/field-visits'
import { FV_KEYS, fvApi } from './api'
import {
  emptyQueue,
  enqueue as enqueueChange,
  failed,
  nextToSend,
  restoreQueue,
  retryAll,
  retryDelay,
  saved,
  sending,
  storedQueue,
  dismiss as dismissEntry,
  type FvChange,
  type FvQueue,
} from './save-queue'

const storageKey = (visitId: string) => `fv-queue:${visitId}`

function restored(visitId: string): FvQueue {
  try {
    return restoreQueue(JSON.parse(localStorage.getItem(storageKey(visitId)) ?? 'null'))
  } catch {
    return emptyQueue
  }
}

/**
 * The visit's save queue (`./save-queue`) wired to the doors: one change on its way at a time, each answer of the server put
 * into the visit's cache, a failure retried after `retryDelay` and at once when the phone is back online. What waits is
 * kept in the phone's storage, so a reload or a sign-in again does not lose an answer.
 */
export function useSaveQueue(visitId: string, editable: boolean) {
  const queryClient = useQueryClient()
  // A visit that can no longer change starts empty: what a reload kept for it would only be refused (FV-DAY).
  const [queue, setQueue] = useState<FvQueue>(() => (editable ? restored(visitId) : emptyQueue))
  const inFlight = useRef<number | null>(null)

  useEffect(() => {
    try {
      const keep = storedQueue(queue)
      if (keep.length > 0) localStorage.setItem(storageKey(visitId), JSON.stringify(keep))
      else localStorage.removeItem(storageKey(visitId))
    } catch {
      /* no storage (private mode): the queue still works for the page's life */
    }
  }, [queue, visitId])

  useEffect(() => {
    const next = nextToSend(queue)
    if (!next || inFlight.current !== null) return
    inFlight.current = next.seq
    setQueue((q) => sending(q, next))
    const put = (visit: FvVisit) => queryClient.setQueryData(FV_KEYS.visit(visitId), visit)
    const send = async (change: FvChange) => {
      switch (change.kind) {
        case 'answer':
          return put(await fvApi.answer(visitId, change.itemKey, change.score, change.finding))
        case 'staff':
          return put(await fvApi.staff(visitId, change.staff))
        case 'words':
          return put(await fvApi.words(visitId, change.objective, change.notes))
        case 'photo': {
          const filed = await fvApi.photo(visitId, change)
          queryClient.setQueryData<FvVisit>(FV_KEYS.visit(visitId), (old) =>
            old && !(old.photos ?? []).some((p) => p.attachmentId === filed.attachmentId)
              ? { ...old, photos: [...(old.photos ?? []), filed], photoCount: old.photoCount + 1 }
              : old,
          )
        }
      }
    }
    send(next.change).then(
      () => {
        inFlight.current = null
        setQueue((q) => saved(q, next))
      },
      (err) => {
        inFlight.current = null
        setQueue((q) => failed(q, next, err))
      },
    )
  }, [queue, visitId, queryClient])

  const failedEntries = queue.entries.filter((e) => e.state === 'failed')
  const failedAttempts = Math.max(0, ...failedEntries.map((e) => e.attempts))
  const failedKeys = failedEntries.map((e) => `${e.key}#${e.attempts}`).join('|')
  useEffect(() => {
    if (failedAttempts === 0) return
    const timer = setTimeout(() => setQueue(retryAll), retryDelay(failedAttempts))
    return () => clearTimeout(timer)
  }, [failedAttempts, failedKeys])

  useEffect(() => {
    const online = () => setQueue(retryAll)
    window.addEventListener('online', online)
    return () => window.removeEventListener('online', online)
  }, [])

  const enqueue = useCallback((change: FvChange) => setQueue((q) => enqueueChange(q, change)), [])
  const retryNow = useCallback(() => setQueue(retryAll), [])
  const dismiss = useCallback((key: string) => setQueue((q) => dismissEntry(q, key)), [])
  return { queue, enqueue, retryNow, dismiss }
}
