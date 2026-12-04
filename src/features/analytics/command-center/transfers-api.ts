/**
 * The command center's two transfer reads (oms 1040; BackOffice spec 4717 ticket 4754). Through `@/core/api`
 * (`.claude/rules/api-envelope.md`). Behind the analytics view grant like every command center read; absent (404) unless
 * `CommandCenter:Home` and `DemandPlanning:Transfers` are both on, and the cards then draw nothing.
 */
import { api } from "@/core/api";
import type {
  CcStoreTransferSide,
  CcStoreTransfers,
  CcTransferRoom,
} from "@/core/models/command-center";
import { CC_KEYS } from "./api";

const side = (s: CcStoreTransferSide | undefined): CcStoreTransferSide => ({
  trips: 0,
  lines: 0,
  qty: 0,
  value: 0,
  heldBack: 0,
  heldBackValue: 0,
  ...s,
  proposals: (s?.proposals ?? []).map((p) => ({ ...p, items: p.items ?? [] })),
});

export const ccTransfersApi = {
  /** `GET CommandCenter/StoreProfile/{store}/Transfers` — today's proposals the pharmacy gives and receives. */
  async store(store: string): Promise<CcStoreTransfers> {
    const answer = await api.get<CcStoreTransfers>(
      `CommandCenter/StoreProfile/${encodeURIComponent(store)}/Transfers`,
    );
    return {
      ...answer,
      gives: side(answer?.gives),
      receives: side(answer?.receives),
    };
  },
  /** `GET CommandCenter/Supply/Transfers` — today's proposals in total and by region (the reader's stores only when restricted). */
  async room(): Promise<CcTransferRoom> {
    const answer = await api.get<CcTransferRoom>(
      "CommandCenter/Supply/Transfers",
    );
    return { ...answer, regions: answer?.regions ?? [] };
  },
};

export const ccStoreTransfersQuery = (store: string) => ({
  queryKey: [...CC_KEYS.all, "transfers", "store", store] as const,
  queryFn: () => ccTransfersApi.store(store),
  retry: false,
});

export const ccRoomTransfersQuery = () => ({
  queryKey: [...CC_KEYS.all, "transfers", "room"] as const,
  queryFn: () => ccTransfersApi.room(),
  retry: false,
});
