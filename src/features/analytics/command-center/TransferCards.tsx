import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import { apiErrorMessage } from "@/core/api";
import {
  canViewTransfers,
  transfersAbsent,
} from "@/core/demand-planning-transfers";
import { usePermissions } from "@/core/permissions";
import Ltr from "@/core/ui/Ltr";
import { count, sar } from "./format";
import type { CcT } from "./lang";
import {
  roomCard,
  storeTransferCard,
  type StoreTransferSideView,
} from "./transfers-card";
import { ccRoomTransfersQuery, ccStoreTransfersQuery } from "./transfers-api";

/**
 * The command center's transfer cards (oms 1040, BackOffice spec 4717 ticket 4754):
 *
 * - `StoreTransfersCard` on the store profile: what the pharmacy is proposed to give and to receive today, trip by trip,
 *   each opening the Proposals page on its trip.
 * - `SupplyTransfersCard`, the Forecast & Supply card: the day's proposals in total and by region. The web has no
 *   Forecast & Supply room, so it stands on the command center home, under the brief and the map.
 *
 * With the transfers switch off the routes 404 and the cards are not drawn at all. The links go to the Proposals page
 * only for a reader with the transfers view grant (`DemandPlanningTransfers:01`); for others the figures stand alone.
 * The figures are the server's; the page computes none.
 */

function Card({
  marker,
  title,
  children,
}: {
  marker: Record<string, string>;
  title: string;
  children: ReactNode;
}) {
  return (
    <section
      className="flex min-w-0 flex-col gap-3 rounded-lg border border-border/60 bg-card p-4"
      {...marker}
    >
      <h3 className="text-sm font-semibold tracking-tight">{title}</h3>
      {children}
    </section>
  );
}

/** A link to the Proposals page, or the same words without one for a reader who may not open it. */
function ToProposals({
  href,
  may,
  children,
  marker,
}: {
  href: string;
  may: boolean;
  children: ReactNode;
  marker?: Record<string, string>;
}) {
  return may ? (
    <Link
      to={href}
      className="text-primary underline-offset-2 hover:underline"
      {...marker}
    >
      {children}
    </Link>
  ) : (
    <>{children}</>
  );
}

/** "3 trips · 7 lines · SAR 1,460", and the held-back trips apart. */
function Totals({
  trips,
  lines,
  value,
  heldBack,
  heldBackValue,
  t,
}: {
  trips: number;
  lines: number;
  value: number;
  heldBack: number;
  heldBackValue: number;
  t: CcT;
}) {
  return (
    <p className="flex flex-wrap gap-x-2 text-sm">
      <span>
        <Ltr>{count(trips)}</Ltr> {t("transfers.trips")}
      </span>
      <span>
        · <Ltr>{count(lines)}</Ltr> {t("transfers.lines")}
      </span>
      <span className="font-medium">
        · <Ltr>{sar(value, t)}</Ltr>
      </span>
      {heldBack > 0 && (
        <span className="text-muted-foreground" data-cc-transfers-held>
          · <Ltr>{count(heldBack)}</Ltr> {t("transfers.heldBack")} (
          <Ltr>{sar(heldBackValue, t)}</Ltr>)
        </span>
      )}
    </p>
  );
}

function Side({
  side,
  may,
  t,
}: {
  side: StoreTransferSideView;
  may: boolean;
  t: CcT;
}) {
  return (
    <div
      className="flex min-w-0 flex-col gap-1.5"
      data-cc-transfers-side={side.key}
    >
      <h4 className="text-xs font-medium text-muted-foreground">
        {t(`transfers.${side.key}`)}
      </h4>
      <Totals {...side} t={t} />
      {side.proposals.length > 0 && (
        <ul className="flex flex-col gap-1 text-sm">
          {side.proposals.map((p) => (
            <li
              key={p.tripId}
              className="flex flex-wrap items-baseline gap-x-2"
              data-cc-transfers-trip={p.tripId}
            >
              <ToProposals
                href={p.href}
                may={may}
                marker={{ "data-cc-transfers-link": "" }}
              >
                {t(side.key === "gives" ? "transfers.to" : "transfers.from")}{" "}
                <Ltr>{p.store}</Ltr>
              </ToProposals>
              {p.city && (
                <span className="text-xs text-muted-foreground">
                  <bdi>{p.city}</bdi>
                </span>
              )}
              <span className="text-xs text-muted-foreground">
                {t(
                  p.pairedBy === "city"
                    ? "transfers.sameCity"
                    : "transfers.sameRegion",
                )}
                {p.case === "deadstock" && <> · {t("transfers.deadStock")}</>}
              </span>
              <span className="ms-auto tabular-nums">
                <Ltr>{count(p.lines)}</Ltr> {t("transfers.lines")} ·{" "}
                <Ltr>{sar(p.value, t)}</Ltr>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** The store profile's card. Nothing with the switch off. */
export function StoreTransfersCard({ store, t }: { store: string; t: CcT }) {
  const may = canViewTransfers(usePermissions());
  const query = useQuery(ccStoreTransfersQuery(store));
  if (query.isPending || (query.isError && transfersAbsent(query.error)))
    return null;
  if (query.isError)
    return (
      <Card
        marker={{ "data-cc-transfers": "store" }}
        title={t("transfers.storeTitle")}
      >
        <p className="text-xs text-muted-foreground">
          {apiErrorMessage(query.error, t("transfers.failed"))}
        </p>
      </Card>
    );
  const card = storeTransferCard(query.data);
  return (
    <Card
      marker={{ "data-cc-transfers": "store" }}
      title={t("transfers.storeTitle")}
    >
      {card.empty ? (
        <p className="text-sm text-muted-foreground" data-cc-transfers-empty>
          {t("transfers.storeNone")}
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {card.sides.map((side) => (
            <Side key={side.key} side={side} may={may} t={t} />
          ))}
        </div>
      )}
      {may && (
        <ToProposals
          href={card.allHref}
          may={may}
          marker={{ "data-cc-transfers-all": "" }}
        >
          {t("transfers.openProposals")}
        </ToProposals>
      )}
    </Card>
  );
}

/** The Forecast & Supply card on the home. Nothing with the switch off. */
export function SupplyTransfersCard({ t }: { t: CcT }) {
  const may = canViewTransfers(usePermissions());
  const query = useQuery(ccRoomTransfersQuery());
  if (query.isPending || (query.isError && transfersAbsent(query.error)))
    return null;
  if (query.isError)
    return (
      <Card
        marker={{ "data-cc-transfers": "room" }}
        title={t("transfers.roomTitle")}
      >
        <p className="text-xs text-muted-foreground">
          {apiErrorMessage(query.error, t("transfers.failed"))}
        </p>
      </Card>
    );
  const room = query.data;
  const card = roomCard(room);
  return (
    <Card
      marker={{ "data-cc-transfers": "room" }}
      title={t("transfers.roomTitle")}
    >
      <p className="text-xs text-muted-foreground">
        {t(
          room.restricted
            ? "transfers.roomNoteRestricted"
            : "transfers.roomNote",
        )}
      </p>
      {card.empty ? (
        <p className="text-sm text-muted-foreground" data-cc-transfers-empty>
          {t("transfers.roomNone")}
        </p>
      ) : (
        <>
          <Totals {...room} t={t} />
          <table className="w-full text-sm" data-cc-transfers-regions>
            <caption className="sr-only">{t("transfers.byRegion")}</caption>
            <thead>
              <tr className="border-b border-border/60 text-xs text-muted-foreground">
                <th scope="col" className="py-1.5 text-start font-medium">
                  {t("transfers.region")}
                </th>
                <th scope="col" className="py-1.5 text-end font-medium">
                  {t("transfers.tripsCol")}
                </th>
                <th scope="col" className="py-1.5 text-end font-medium">
                  {t("transfers.valueCol")}
                </th>
                <th scope="col" className="py-1.5 text-end font-medium">
                  {t("transfers.heldBackCol")}
                </th>
              </tr>
            </thead>
            <tbody>
              {card.regions.map((r) => (
                <tr
                  key={r.region || "-"}
                  className="border-b border-border/40 last:border-0"
                  data-cc-transfers-region={r.region}
                >
                  <th scope="row" className="py-1 text-start font-normal">
                    <ToProposals href={r.href} may={may}>
                      <bdi>{r.region || t("transfers.noRegion")}</bdi>
                    </ToProposals>
                  </th>
                  <td className="py-1 text-end tabular-nums">
                    <Ltr>{count(r.trips)}</Ltr>
                  </td>
                  <td className="py-1 text-end tabular-nums">
                    <Ltr>{sar(r.value, t)}</Ltr>
                  </td>
                  <td className="py-1 text-end tabular-nums">
                    <Ltr>{count(r.heldBack)}</Ltr>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      {may && (
        <ToProposals
          href={card.allHref}
          may={may}
          marker={{ "data-cc-transfers-all": "" }}
        >
          {t("transfers.openProposals")}
        </ToProposals>
      )}
    </Card>
  );
}
