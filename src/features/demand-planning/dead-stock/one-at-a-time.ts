import { useRef } from 'react'

/**
 * One send at a time, held by a ref: a second click lands before the pending state is drawn, and a decision or a mark
 * is never sent twice. `once(send)` runs `send` unless one is under way; the mutation's `onSettled` calls `settled`.
 */
export function useOneAtATime(): { once: (send: () => void) => void; settled: () => void } {
  const sending = useRef(false)
  return {
    once: (send) => {
      if (sending.current) return
      sending.current = true
      send()
    },
    settled: () => {
      sending.current = false
    },
  }
}
