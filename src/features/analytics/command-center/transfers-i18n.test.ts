// oms 1040: every word the transfer cards say is in both locale files, and the Arabic is Arabic.
import { describe, expect, it } from "vitest";
import en from "@/locales/en/command-center.json";
import ar from "@/locales/ar/command-center.json";
import { hasLocaleKey } from "@/core/test/locale";

const KEYS = [
  "storeTitle",
  "storeNone",
  "gives",
  "receives",
  "to",
  "from",
  "sameCity",
  "sameRegion",
  "deadStock",
  "trips",
  "lines",
  "heldBack",
  "openProposals",
  "failed",
  "roomTitle",
  "roomNote",
  "roomNoteRestricted",
  "roomNone",
  "byRegion",
  "region",
  "tripsCol",
  "valueCol",
  "heldBackCol",
  "noRegion",
].map((k) => `transfers.${k}`);

describe("command-center transfer cards — en and ar", () => {
  it.each([en, ar])("hold every key the cards use", (locale) => {
    for (const key of KEYS)
      expect([key, hasLocaleKey(locale, key)]).toEqual([key, true]);
  });

  it("the Arabic is Arabic", () => {
    for (const key of KEYS)
      expect(
        String(
          key
            .split(".")
            .reduce<unknown>((n, p) => (n as Record<string, unknown>)[p], ar),
        ),
      ).toMatch(/[؀-ۿ]/);
  });
});
