import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router";
import type { CcLang } from "@/core/models/command-center";
import { fsi } from "@/core/util/bidi";
import { homeQuery } from "./api";
import Brief from "./Brief";
import { filterOf, withFilter, withStore } from "./home-url";
import KingdomMap from "./KingdomMap";
import PageFrame from "./PageFrame";
import QueryState from "./QueryState";
import { CcBand } from "./reach";
import ScorecardPanel from "./ScorecardPanel";
import StatusLine from "./StatusLine";
import { SupplyTransfersCard } from "./TransferCards";
import type { CcT } from "./lang";

/**
 * The Retail Command Center home (oms 946, BackOffice spec 4165 "The home page"): the morning brief on the start side,
 * the kingdom map and the region table on the end side (947, with the scorecard panel a pharmacy opens). In the
 * command center's frame (`./PageFrame`): absent while the server does not offer it, behind the analytics view grant,
 * in English or Arabic (`?lang=`, decisions §3) with the switch beside the status line. The server is asked for the
 * brief in the page language. The page computes no figure, colour or order.
 */
export default function CommandCenterPage() {
  return (
    <PageFrame
      titleKey="title"
      subtitleKey="subtitle"
      lead={({ lang, t }) => <HomeStatus lang={lang} t={t} />}
    >
      {({ lang, t }) => <Home lang={lang} t={t} />}
    </PageFrame>
  );
}

/** The status line under the title, once the home has answered (the same query the body reads: one request). */
function HomeStatus({ lang, t }: { lang: CcLang; t: CcT }) {
  const home = useQuery(homeQuery(lang));
  return home.data ? (
    <StatusLine dataAsOf={home.data.dataAsOf} runs={home.data.runs} t={t} />
  ) : null;
}

function Home({ lang, t }: { lang: CcLang; t: CcT }) {
  const home = useQuery(homeQuery(lang));
  // 947: the map filter and the open scorecard live in the URL, so a brief link opens the same panel a map point does.
  const [params, setParams] = useSearchParams();
  const filter = filterOf(params);
  const store = params.get("store");
  return (
    <>
      <QueryState
        query={home}
        loading={t("loading")}
        failed={t("loadFailed")}
        lang={lang}
      >
        {(data) => (
          <>
            {data.brief?.isEarlierNight && !data.briefHidden && (
              <p
                className="text-sm text-muted-foreground"
                data-cc-previous-night
              >
                {t("previousNight", { night: fsi(data.brief.night) })}
              </p>
            )}
            {/* Spec 4457 (4555, 4561): a restricted reader's band; their home has no brief (hidden, not "not yet"). */}
            <CcBand band={data.band} lang={lang} />
            <div
              className={
                data.brief && !data.briefHidden
                  ? "grid gap-4 lg:grid-cols-2"
                  : "grid gap-4"
              }
            >
              {data.brief && !data.briefHidden && (
                <Brief brief={data.brief} lang={lang} filter={filter} t={t} />
              )}
              <KingdomMap
                home={data}
                filter={filter}
                onFilter={(next) =>
                  setParams(withFilter(params, next), { replace: true })
                }
                onStore={(code) => setParams(withStore(params, code))}
                lang={lang}
                t={t}
              />
            </div>
            {/* oms 1040 (BO 4754, D8): the Forecast & Supply card — the web has no such room, so it stands on the home. */}
            <SupplyTransfersCard t={t} />
          </>
        )}
      </QueryState>
      {store && (
        <ScorecardPanel
          storeCode={store}
          lang={lang}
          t={t}
          onClose={() => setParams(withStore(params, null))}
          // 950's "Ask the copilot" for the pharmacy has no question to send: the shipped scorecard carries none (1017).
        />
      )}
    </>
  );
}
