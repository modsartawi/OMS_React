/**
 * Test-only: what happened to the 1071 fixture order, as BackOffice 5050 and 5051 send it (`WpOrderTimeline.cs`,
 * `WpOrderProcessing.cs`, `WpOrderLiveCheckModels.cs`, camelCase): the detail's timeline merged in time order, the
 * on-demand processing answer, and the live check's three outcomes. Not imported by app code.
 */
import { DETAIL_WIRE } from './wp-order-fixtures'

/** The server's merge: time order, the lifecycle's order at the same second, an untimed status update last. */
export const TIMELINE_WIRE = [
  { time: '2026-12-08T14:05:00', kind: 'Created', status: '', reason: '', user: '', isSuccess: null, branchLicense: '', storeCode: '', trxNumber: '', trxType: null, ageDays: null, lines: [] },
  {
    time: '2026-12-08T14:06:00',
    kind: 'Allocated',
    status: '',
    reason: '',
    user: '',
    isSuccess: null,
    branchLicense: 'LIC-55021',
    storeCode: '',
    trxNumber: '',
    trxType: null,
    ageDays: null,
    lines: [{ activityId: 'ACT-1', tradeCode: 'TD-GLUCO', authStatus: '', rejectionReason: '', quantity: null }],
  },
  { time: '2026-12-08T14:10:00', kind: 'StatusUpdate', status: 'FAILED', reason: 'Branch licence expired', user: '', isSuccess: null, branchLicense: '', storeCode: '', trxNumber: '', trxType: null, ageDays: null, lines: [] },
  {
    time: '2026-12-08T14:20:00',
    kind: 'AuthorizationResponse',
    status: 'PARTIAL',
    reason: '',
    user: '',
    isSuccess: null,
    branchLicense: 'LIC-55021',
    storeCode: '',
    trxNumber: '',
    trxType: null,
    ageDays: null,
    lines: [
      { activityId: 'ACT-1', tradeCode: 'TD-GLUCO', authStatus: 'Approved', rejectionReason: '', quantity: null },
      { activityId: 'ACT-2', tradeCode: 'TD-PARA', authStatus: 'Rejected', rejectionReason: 'Not covered by the payer', quantity: null },
    ],
  },
  { time: '2026-12-08T16:42:00', kind: 'Invoiced', status: '', reason: '', user: '', isSuccess: null, branchLicense: '', storeCode: 'P101', trxNumber: 'P101-0091-008812', trxType: 1, ageDays: null, lines: [] },
  { time: null, kind: 'StatusUpdate', status: 'READY', reason: '', user: '', isSuccess: null, branchLicense: '', storeCode: '', trxNumber: '', trxType: null, ageDays: null, lines: [] },
]

export const DETAIL_WITH_TIMELINE_WIRE = { ...DETAIL_WIRE, timeline: TIMELINE_WIRE }

/** The processing answer: four outbox jobs in queue order (one completed, one failed, one stuck, one pending), two calls. */
export const PROCESSING_WIRE = {
  orderId: DETAIL_WIRE.orderId,
  outbox: [
    { outboxId: 'OB-1', actionType: 'Allocate', actionId: 'A-1', userId: '', status: 'C', statusName: 'Completed', attemptCount: 1, entryTime: '2026-12-08T14:06:00', lastAttemptTime: '2026-12-08T14:06:02', nextAttemptTime: null, errorMessage: '', durationMs: 840 },
    { outboxId: 'OB-2', actionType: 'UpdateStatus', actionId: 'U-1', userId: 'E1001', status: 'F', statusName: 'Failed', attemptCount: 5, entryTime: '2026-12-08T14:10:00', lastAttemptTime: '2026-12-08T14:40:00', nextAttemptTime: null, errorMessage: 'HTTP 503 from Wasfaty+', durationMs: 20011 },
    { outboxId: 'OB-3', actionType: 'Submit', actionId: 'S-1', userId: '', status: 'G', statusName: 'Processing', attemptCount: 2, entryTime: '2026-12-08T15:00:00', lastAttemptTime: '2026-12-08T15:01:00', nextAttemptTime: '2026-12-08T15:06:00', errorMessage: '', durationMs: 0 },
    { outboxId: 'OB-4', actionType: 'Invoice', actionId: 'I-1', userId: '', status: 'P', statusName: 'Pending', attemptCount: 0, entryTime: '2026-12-08T16:43:00', lastAttemptTime: null, nextAttemptTime: null, errorMessage: '', durationMs: 0 },
  ],
  calls: [
    { serviceName: 'WasfatyPlus', actionName: 'UpdateOrderStatus', time: '2026-12-08T14:10:03', httpStatus: 503, durationMs: 20011, errorMessage: '' },
    { serviceName: 'WasfatyPlus', actionName: 'SubmitOrder', time: '2026-12-08T15:01:00', httpStatus: 200, durationMs: 412, errorMessage: '' },
  ],
  isCallsTruncated: false,
  callsUnavailable: false,
}

/** Wasfaty+ answered: their order status is not ours, and one line's authorization disagrees. */
export const LIVE_MISMATCH_WIRE = {
  orderId: DETAIL_WIRE.orderId,
  orderNo: DETAIL_WIRE.orderNo,
  checkedAt: '2026-12-10T09:15:00',
  outcome: 'Answered',
  didNotAnswerReason: null,
  ourStatus: 'Allocated',
  theirStatus: 'CANCELLED',
  statusMismatch: true,
  authOutcome: 'Answered',
  authDidNotAnswerReason: null,
  lines: [
    { activityId: 'ACT-1', genericCode: 'GEN-METF-500', tradeCode: 'TD-GLUCO', ourAuthStatus: 'Approved', ourRejectionReason: '', theyHaveIt: true, theirAuthStatus: 'Rejected', theirRejectionReason: 'Quantity above limit', mismatch: true },
    { activityId: 'ACT-2', genericCode: 'GEN-PARA-500', tradeCode: '', ourAuthStatus: 'Rejected', ourRejectionReason: 'Not covered by the payer', theyHaveIt: false, theirAuthStatus: null, theirRejectionReason: null, mismatch: false },
  ],
  unmatchedTheirLines: [{ tradeCode: 'TD-OTHER', authStatus: 'Approved', rejectionReason: '' }],
  hasMismatch: true,
}

/** Wasfaty+ did not answer (an error status): nothing of theirs, nothing flagged. */
export const LIVE_DID_NOT_ANSWER_WIRE = {
  ...LIVE_MISMATCH_WIRE,
  outcome: 'DidNotAnswer',
  didNotAnswerReason: 'HTTP 503',
  theirStatus: null,
  statusMismatch: false,
  authOutcome: 'NotAsked',
  lines: LIVE_MISMATCH_WIRE.lines.map((l) => ({ ...l, theyHaveIt: false, theirAuthStatus: null, theirRejectionReason: null, mismatch: false })),
  unmatchedTheirLines: [],
  hasMismatch: false,
}

/** Wasfaty+ answered, with no order of that number. */
export const LIVE_NO_SUCH_ORDER_WIRE = { ...LIVE_DID_NOT_ANSWER_WIRE, outcome: 'NoSuchOrder', didNotAnswerReason: null }
