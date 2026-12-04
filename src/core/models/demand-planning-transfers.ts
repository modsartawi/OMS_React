// Demand planning — store transfers (BackOffice spec 4717), as SIS.Api answers them. Dates are local wall clock, no zone;
// `null` = none. Every route is absent (404) unless `DemandPlanning:Home` and `DemandPlanning:Transfers` are both `X`.

/** `DpTransferCases`: a store about to run out, or another store's dead stock. */
export const TRANSFER_CASES = ["shortage", "deadstock"] as const;

/** One proposal: what a giver can move to a receiver for one item (BackOffice 4747 `DpTransferLine`, + 4748/4749). */
export interface TransferLine {
  proposalId: string;
  /** 4749: the trip the proposal belongs to. */
  tripId: string;
  case: string;
  receiver: string;
  receiverCity: string;
  giver: string;
  giverCity: string;
  region: string;
  item: string;
  itemName: string;
  warehouse: string;
  /** The owed line (`DpOrderLineOutcome.OutcomeId`); '' for dead stock. */
  outcomeId: string;
  needQty: number;
  expectedStatus: string;
  expectedOn: string | null;
  runOutOn: string | null;
  receiverStock: number;
  receiverAverage: number;
  receiverCover: number;
  giverStock: number;
  /** The giver's average sale a day; 0 = none. */
  giverAverage: number;
  giverCover: number;
  giverKeeps: number;
  giverExcess: number;
  giverReturnQty?: number;
  giverOffer?: number;
  expiry?: string | null;
  packSize: number;
  qty: number;
  unitCost: number;
  value: number;
  isCostMissing: boolean;
}

/** One store's proposals of the day (`by=receiver`: what it receives; `by=giver`: what it gives). */
export interface TransferStore {
  store: string;
  city: string;
  rows: number;
  qty: number;
  value: number;
  lines: TransferLine[];
}

/** `GET DemandPlanning/Transfers?day=&by=receiver|giver&store=` (BackOffice 4747 `DpTransferDayView`). */
export interface TransferDay {
  day: string;
  by: string;
  store: string;
  /** The day's transfer night: '' not started, waiting, running, done, failed. */
  nightStatus: string;
  nightError: string;
  stores: TransferStore[];
}
