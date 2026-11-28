/**
 * The Reject dialog's rule (oms 1004): a rejection needs a reason, and the proposer sees it. The server refuses a blank
 * note with `DutyRejectNeedsNote`; this side keeps Reject disabled until one is written. Pure.
 */

export interface RejectCheck {
  ready: boolean
  problem: 'required' | null
}

export function rejectCheck(note: string): RejectCheck {
  return note.trim() === '' ? { ready: false, problem: 'required' } : { ready: true, problem: null }
}

/** `POST StoreDutyWeb/Proposals/Reject`'s body. */
export function rejectBody(proposalId: string, note: string): { proposalId: string; note: string } {
  return { proposalId, note: note.trim() }
}
