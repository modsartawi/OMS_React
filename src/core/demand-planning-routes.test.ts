// oms 1040 (BackOffice spec 4717): the Proposals page's address, built in one place for every caller.
import { describe, expect, it } from "vitest";
import {
  TRANSFER_PROPOSALS_PATH,
  transferProposalsHref,
} from "./demand-planning-routes";

describe("the transfer proposals address", () => {
  it("is the demand-planning area path, without a query when nothing is named", () => {
    expect(TRANSFER_PROPOSALS_PATH).toBe(
      "/demand-planning/transfers/proposals",
    );
    expect(transferProposalsHref()).toBe(
      "/demand-planning/transfers/proposals",
    );
  });

  it("opens on one trip", () => {
    expect(transferProposalsHref({ trip: "01JTRIP" })).toBe(
      "/demand-planning/transfers/proposals?trip=01JTRIP",
    );
  });

  it("narrows to a store, a region and a day, escaping each value, and drops empty ones", () => {
    expect(
      transferProposalsHref({
        store: "T47 R",
        region: "Center & North",
        day: "2091-05-06",
        trip: "",
      }),
    ).toBe(
      "/demand-planning/transfers/proposals?day=2091-05-06&store=T47+R&region=Center+%26+North",
    );
  });
});
