import { beforeEach, describe, expect, it, vi } from "vitest";
import { init } from "@/assets/data";
import { Host } from "@/web/background/IPC";
import {
  computePriceEstimate,
  resolveCurrencyDisplay,
} from "@/web/price-check/trade/currency-display";
import {
  PricingResult,
  createTradeRequest,
  requestResults,
  requestTradeWhisper,
} from "@/web/price-check/trade/pathofexile-trade";
import {
  FilterTag,
  ItemIsElementalModifier,
} from "@/web/price-check/filters/interfaces";
import { ItemCategory, ItemRarity } from "@/parser";
import { createVirtualItem } from "@/parser/ParsedItem";
import {
  RATE_LIMIT_RULES,
  TENCENT_LOGIN_MESSAGE,
} from "@/web/price-check/trade/common";
import { setupTests } from "@specs/vitest.setup";

function makeListing(
  amount: number,
  currency = "exalted",
  overrides: Partial<PricingResult> = {},
): PricingResult {
  return {
    id: `id-${amount}-${currency}`,
    relativeDate: "1天前",
    priceAmount: amount,
    priceCurrency: currency,
    isMine: false,
    hasNote: true,
    isInstantBuyout: true,
    accountName: "seller#1234",
    accountStatus: "online",
    ign: "SellerChar",
    ...overrides,
  };
}

describe("currency-display & estimate", () => {
  beforeEach(async () => {
    setupTests();
    await init("cmn-Hans");
  });

  it("resolves currency labels and local icons for CN and EN", () => {
    const cnEx = resolveCurrencyDisplay("exalted", "cmn-Hans");
    expect(cnEx.label).toBe("崇高石");
    expect(cnEx.icon).toBe("/images/exa.png");

    const cnDiv = resolveCurrencyDisplay("divine", "cmn-Hans");
    expect(cnDiv.label).toBe("神圣石");
    expect(cnDiv.icon).toBe("/images/divine.png");

    const enEx = resolveCurrencyDisplay("exalted", "en");
    expect(enEx.label).toBe("exalted");
    expect(enEx.icon).toBe("/images/exa.png");
  });

  it("computes trimmed median, P20-P80 range, and confidence", () => {
    const prices = [1, 10, 11, 12, 12, 13, 13, 14, 15, 16, 18, 999];
    const results = prices.map((p) => makeListing(p, "exalted"));

    const est = computePriceEstimate(results);
    expect(est).not.toBeNull();
    expect(est!.currency).toBe("exalted");
    expect(est!.median).toBe(13);
    expect(est!.min).toBe(11);
    expect(est!.max).toBe(15);
    expect(est!.count).toBe(12);
    expect(est!.confidence).toBe("high");
  });

  it("ignores gone/zero listings and prefers dominant currency", () => {
    const results = [
      undefined,
      makeListing(1, "chaos", { gone: true }),
      makeListing(0, "exalted"),
      makeListing(5, "no price"),
      makeListing(2, "divine"),
      makeListing(3, "divine"),
      makeListing(4, "divine"),
      makeListing(10, "exalted"),
    ];

    const est = computePriceEstimate(results);
    expect(est).not.toBeNull();
    expect(est!.currency).toBe("divine");
    expect(est!.median).toBe(3);
    expect(est!.count).toBe(3);
    expect(est!.excluded).toBe(1);
    expect(est!.normalized).toBe(false);
    expect(est!.confidence).toBe("low");
  });

  it("uses normalized prices when most listings can be converted to one currency", () => {
    const ex = {
      id: "exalted",
      abbrev: "ex",
      ref: "",
      text: "",
      icon: "",
    } as const;
    const results = [
      makeListing(1, "divine", {
        normalizedPrice: "200",
        normalizedPriceCurrency: ex,
      }),
      makeListing(150, "exalted", {
        normalizedPrice: "150",
        normalizedPriceCurrency: ex,
      }),
      makeListing(180, "exalted", {
        normalizedPrice: "180",
        normalizedPriceCurrency: ex,
      }),
      makeListing(10, "chaos", {
        normalizedPrice: "190",
        normalizedPriceCurrency: ex,
      }),
      makeListing(210, "exalted", {
        normalizedPrice: "210",
        normalizedPriceCurrency: ex,
      }),
    ];
    const est = computePriceEstimate(results);
    expect(est!.normalized).toBe(true);
    expect(est!.currency).toBe("exalted");
    expect(est!.median).toBe(190);
    expect(est!.count).toBe(5);
    expect(est!.excluded).toBe(0);
  });

  it("downgrades confidence when many listings use other currencies", () => {
    const tight = Array.from({ length: 10 }, () => makeListing(10, "exalted"));
    expect(computePriceEstimate(tight)!.confidence).toBe("high");

    const mixed = [
      ...tight,
      ...Array.from({ length: 6 }, (_, i) => makeListing(1 + i, "transmute")),
    ];
    const est = computePriceEstimate(mixed)!;
    expect(est.currency).toBe("exalted");
    expect(est.excluded).toBe(6);
    // 10 / 16 = 62.5% < 70%，从「高」降为「中」
    expect(est.confidence).toBe("medium");
  });

  it("returns null when no valid listings exist", () => {
    expect(
      computePriceEstimate([
        undefined,
        makeListing(5, "exalted", { gone: true }),
      ]),
    ).toBeNull();
  });

  it("builds trade request safely when stats contain empty tradeId or elemental_dps", () => {
    const item = createVirtualItem({
      rarity: ItemRarity.Rare,
      category: ItemCategory.Bow,
      info: {
        name: "双弦弓",
        refName: "Dualstring Bow",
        namespace: "ITEM",
        icon: "",
        tags: [],
        w: 2,
        h: 4,
      },
      rawText: "",
    });
    const req = createTradeRequest(
      {
        searchExact: { name: "", baseType: "双弦弓", category: ItemCategory.Bow },
        trade: {
          offline: false,
          onlineInLeague: false,
          listingType: "securable",
          listed: null,
          currency: null,
          league: "瓦尔克拉斯征服者",
          collapseListings: "api",
        },
      },
      [
        {
          tradeId: [],
          statRef: "Missing Trade Id",
          text: "Missing Trade Id",
          tag: FilterTag.Explicit,
          sources: [],
          disabled: false,
        },
        {
          tradeId: undefined as unknown as string[],
          statRef: "Undefined Trade Id",
          text: "Undefined Trade Id",
          tag: FilterTag.Explicit,
          sources: [],
          disabled: false,
        },
        {
          tradeId: ["item.elemental_dps"],
          statRef: "Elemental DPS: #",
          text: "Elemental DPS: #",
          tag: FilterTag.Property,
          sources: [],
          option: { value: ItemIsElementalModifier.Lightning },
          roll: {
            value: 55,
            min: 50,
            max: "",
            default: { min: 50, max: 55 },
            dp: false,
            isNegated: false,
          },
          disabled: false,
        },
      ],
      item,
    );
    expect(req.query.stats.some((g) => g.type === "not")).toBe(true);
  });
});

describe("requestTradeWhisper & fetch token extraction", () => {
  beforeEach(() => {
    setupTests({
      language: "cmn-Hans",
      realm: "pc-tencent",
      accountName: "",
    });
    RATE_LIMIT_RULES.WHISPER.clear();
    RATE_LIMIT_RULES.FETCH.clear();
    vi.clearAllMocks();
  });

  it("sends POST /api/trade2/whisper with token and Ajax headers", async () => {
    const proxySpy = vi.spyOn(Host, "proxy").mockResolvedValue(
      new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );

    await requestTradeWhisper("hideout-token-abc");

    expect(proxySpy).toHaveBeenCalledTimes(1);
    const [url, initOpts] = proxySpy.mock.calls[0];
    expect(url).toBe("poe.game.qq.com/api/trade2/whisper");
    expect(initOpts?.method).toBe("POST");
    expect(initOpts?.body).toBe(JSON.stringify({ token: "hideout-token-abc" }));
    expect(
      (initOpts?.headers as Record<string, string>)["X-Requested-With"],
    ).toBe("XMLHttpRequest");
  });

  it("maps 401 on Tencent endpoint to login prompt", async () => {
    vi.spyOn(Host, "proxy").mockResolvedValue(
      new Response(
        JSON.stringify({ error: { code: 8, message: "Unauthorized" } }),
        {
          status: 401,
          headers: { "content-type": "application/json" },
        },
      ),
    );

    await expect(requestTradeWhisper("tok")).rejects.toThrow(
      TENCENT_LOGIN_MESSAGE,
    );
  });

  it("maps 429 and 404 errors cleanly", async () => {
    vi.spyOn(Host, "proxy").mockResolvedValueOnce(
      new Response("", {
        status: 429,
        headers: { "retry-after": "5" },
      }),
    );
    await expect(requestTradeWhisper("tok")).rejects.toThrow(
      "Rate limit exceeded. Retry after 5s",
    );

    vi.spyOn(Host, "proxy").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          error: { code: 2, message: "Item no longer available" },
        }),
        {
          status: 404,
          headers: { "content-type": "application/json" },
        },
      ),
    );
    await expect(requestTradeWhisper("tok")).rejects.toThrow(
      "Item no longer available",
    );
  });

  it("extracts hideout_token, whisper_token, whisper, and fee from fetch results", async () => {
    vi.spyOn(Host, "proxy").mockResolvedValue(
      new Response(
        JSON.stringify({
          result: [
            {
              id: "listing-1",
              item: {
                ilvl: 81,
                verified: true,
                corrupted: false,
                baseType: "贯心箭袋",
                typeLine: "贯心箭袋",
                frameType: 2,
                icon: "",
                w: 2,
                h: 3,
                extended: {},
              },
              listing: {
                indexed: new Date().toISOString(),
                price: { amount: 2, currency: "exalted", type: "~price" },
                fee: 4200,
                hideout_token: "ht-xyz",
                whisper_token: "wt-xyz",
                whisper: "@Seller Hi, I would like to buy...",
                account: {
                  name: "Seller#1",
                  lastCharacterName: "ArcherCN",
                  online: { league: "奥杜尔秘符" },
                },
              },
            },
          ],
        }),
        {
          status: 200,
          headers: { "content-type": "application/json" },
        },
      ),
    );

    const results = await requestResults("query-1", ["listing-1"], {
      accountName: "Me#0",
    });
    expect(results).toHaveLength(1);
    expect(results[0].isInstantBuyout).toBe(true);
    expect(results[0].fee).toBe(4200);
    expect(results[0].hideoutToken).toBe("ht-xyz");
    expect(results[0].whisperToken).toBe("wt-xyz");
    expect(results[0].whisper).toContain("@Seller");
  });

  it("handles empty property values[] safely without throwing reading '0'", async () => {
    vi.spyOn(Host, "proxy").mockResolvedValue(
      new Response(
        JSON.stringify({
          result: [
            {
              id: "listing-empty-props",
              item: {
                ilvl: 82,
                identified: true,
                corrupted: false,
                baseType: "重革腰带",
                typeLine: "重革腰带",
                name: "",
                rarity: "Rare",
                properties: [
                  { name: "物品等级", values: [], displayMode: 0, type: 78 },
                  { name: "品质", values: [], displayMode: 0, type: 6 },
                  { name: "等级", values: [], displayMode: 0, type: 5 },
                ],
                requirements: [
                  { name: "需求", values: [], displayMode: 0 },
                ],
                grantedSkills: [
                  { name: "获得技能: 等级 10", values: [], displayMode: 0 },
                ],
                sockets: [],
                icon: "",
                w: 2,
                h: 1,
                extended: {},
              },
              listing: {
                indexed: new Date().toISOString(),
                price: { amount: 5, currency: "exalted", type: "~price" },
                account: {
                  name: "Seller#2",
                  lastCharacterName: "WarriorCN",
                  online: { league: "瓦尔克拉斯征服者" },
                },
              },
            },
          ],
        }),
        {
          status: 200,
          headers: { "content-type": "application/json" },
        },
      ),
    );

    const results = await requestResults("query-empty-props", ["listing-empty-props"], {
      accountName: "Me#0",
    });
    expect(results).toHaveLength(1);
    expect(results[0].itemLevel).toBe("82");
    expect(results[0].quality).toBeUndefined();
    expect(results[0].level).toBeUndefined();
  });
});
