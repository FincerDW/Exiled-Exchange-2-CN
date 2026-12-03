import { describe, expect, it } from "vitest";
import { FilterTag, StatFilter } from "@/web/price-check/filters/interfaces";
import { ModifierType } from "@/parser/modifiers";
import { ItemCategory, ItemRarity } from "@/parser";
import {
  applyRollTolerance,
  computeRollQuality,
  defaultToleranceFor,
  formatModTier,
  getActiveModTag,
  getModScopeOptions,
  nextToleranceStep,
  switchModScope,
} from "@/web/price-check/filters/overlay-helpers";

function makeStatFilter(overrides: Partial<StatFilter> = {}): StatFilter {
  return {
    tradeId: ["explicit.stat_1"],
    statRef: "+# to maximum Life",
    text: "+# 生命上限",
    tag: FilterTag.Explicit,
    sources: [
      {
        modifier: {
          info: {
            type: ModifierType.Explicit,
            generation: "prefix",
            tier: 1,
            tags: [],
          },
          stats: [],
        },
        stat: {
          stat: {
            ref: "+# to maximum Life",
            matchers: [],
            better: 1,
            trade: {
              ids: {
                explicit: ["explicit.stat_1"],
                desecrated: ["desecrated.stat_1"],
                fractured: ["fractured.stat_1"],
                rune: ["rune.stat_1"],
              },
            },
          },
        } as unknown as StatFilter["sources"][number]["stat"],
        contributes: { value: 95, min: 80, max: 100 },
      },
    ],
    roll: {
      value: 95,
      min: 86,
      max: undefined,
      default: { min: 86, max: 100 },
      dp: false,
      isNegated: false,
      goodness: 0.75,
    },
    disabled: false,
    ...overrides,
  };
}

describe("overlay-helpers (EasyFarm left badges + roll quality + tolerance)", () => {
  it("resolves active mod tag and switchable scope options cleanly", () => {
    const stat = makeStatFilter();
    expect(getActiveModTag(stat)).toEqual({
      key: "explicit",
      labelKey: "filters.scope_explicit",
      tone: "explicit",
    });

    const opts = getModScopeOptions(stat);
    expect(opts.map((o) => o.key)).toEqual([
      "explicit",
      "desecrated",
      "fractured",
      "rune",
      "any",
    ]);
    expect(opts.find((o) => o.key === "explicit")?.isNative).toBe(true);

    // 切换到「亵渎」作用域
    const desecratedOpt = opts.find((o) => o.key === "desecrated")!;
    switchModScope(stat, desecratedOpt);
    expect(stat.tag).toBe(FilterTag.Desecrated);
    expect(stat.tradeId).toEqual(["desecrated.stat_1"]);
    expect(getActiveModTag(stat).key).toBe("desecrated");

    // 切换到「任意」作用域（合并所有可用 tradeId）
    const anyOpt = opts.find((o) => o.key === "any")!;
    switchModScope(stat, anyOpt);
    expect(stat.tradeId).toEqual([
      "explicit.stat_1",
      "desecrated.stat_1",
      "fractured.stat_1",
      "rune.stat_1",
    ]);
    expect(getActiveModTag(stat)).toEqual({
      key: "any",
      labelKey: "filters.scope_any",
      tone: "any",
    });

    // 综合（Pseudo）与属性（Property）不提供作用域切换下拉
    expect(
      getModScopeOptions(makeStatFilter({ tag: FilterTag.Pseudo })),
    ).toEqual([]);
    expect(
      getModScopeOptions(makeStatFilter({ tag: FilterTag.Property })),
    ).toEqual([]);
  });

  it("formats EasyFarm square T-tier badges (T1 gold / T2-T3 green / T4+ muted)", () => {
    expect(formatModTier(makeStatFilter())).toEqual({
      label: "T1",
      tier: 1,
      level: "t1",
      generation: "prefix",
    });

    const t3Suffix = makeStatFilter({
      sources: [
        {
          modifier: {
            info: {
              type: ModifierType.Desecrated,
              generation: "suffix",
              tier: 3,
              tags: [],
            },
            stats: [],
          },
          stat: {} as StatFilter["sources"][number]["stat"],
        },
      ],
      tag: FilterTag.Desecrated,
    });
    expect(formatModTier(t3Suffix)).toEqual({
      label: "T3",
      tier: 3,
      level: "t23",
      generation: "suffix",
    });

    const t5 = makeStatFilter({
      sources: [
        {
          modifier: {
            info: {
              type: ModifierType.Explicit,
              generation: "prefix",
              tier: 5,
              tags: [],
            },
            stats: [],
          },
          stat: {} as StatFilter["sources"][number]["stat"],
        },
      ],
    });
    expect(formatModTier(t5)).toEqual({
      label: "T5",
      tier: 5,
      level: "other",
      generation: "prefix",
    });

    // 综合 / 符文 / 基底不显示等阶方框
    expect(formatModTier(makeStatFilter({ tag: FilterTag.Pseudo }))).toBeNull();
    expect(
      formatModTier(makeStatFilter({ tag: FilterTag.Augment })),
    ).toBeNull();
    expect(
      formatModTier(makeStatFilter({ tag: FilterTag.Implicit })),
    ).toBeNull();
  });

  it("computes local roll quality percentage and handles fixed or over-rolled stats", () => {
    expect(computeRollQuality(makeStatFilter())).toEqual({
      text: "75%",
      tier: "mid",
    });

    const corruptedOverRoll = makeStatFilter({
      roll: {
        value: 64,
        min: 60,
        max: undefined,
        default: { min: 60, max: 64 },
        bounds: { min: 40, max: 60 },
        dp: false,
        isNegated: false,
        goodness: 1.2,
      },
    });
    expect(computeRollQuality(corruptedOverRoll)).toEqual({
      text: "100%",
      tier: "high",
    });

    const fixedRoll = makeStatFilter({
      sources: [
        {
          modifier: {
            info: {
              type: ModifierType.Fractured,
              generation: "suffix",
              tags: [],
            },
            stats: [],
          },
          stat: {} as StatFilter["sources"][number]["stat"],
          contributes: { value: 2, min: 2, max: 2 },
        },
      ],
      roll: {
        value: 2,
        min: 2,
        max: undefined,
        default: { min: 2, max: 2 },
        dp: false,
        isNegated: false,
        goodness: 1,
      },
    });
    expect(computeRollQuality(fixedRoll)).toEqual({
      text: "—",
      tier: "muted",
    });
  });

  it("cycles tolerance steps and updates min/max roll bounds cleanly", () => {
    expect(nextToleranceStep(0)).toBe(10);
    expect(nextToleranceStep(10)).toBe(20);
    expect(nextToleranceStep(20)).toBe(0);
    expect(nextToleranceStep(2)).toBe(10);
    expect(nextToleranceStep(5)).toBe(10);
    expect(nextToleranceStep(100)).toBe(0);

    const posStat = makeStatFilter({
      roll: {
        value: 100,
        min: 100,
        max: undefined,
        default: { min: 100, max: 100 },
        dp: false,
        isNegated: false,
      },
    });
    const negStat = makeStatFilter({
      roll: {
        value: 100,
        min: undefined,
        max: 100,
        default: { min: 100, max: 100 },
        dp: false,
        isNegated: false,
      },
    });
    const boundedUnique = makeStatFilter({
      roll: {
        value: 27,
        min: 27,
        max: undefined,
        default: { min: 27, max: 27 },
        bounds: { min: 20, max: 30 },
        dp: false,
        isNegated: false,
      },
    });

    applyRollTolerance([posStat, negStat, boundedUnique], 10);
    expect(posStat.roll!.min).toBe(90);
    expect(negStat.roll!.max).toBe(110);
    expect(boundedUnique.roll!.min).toBe(26);

    applyRollTolerance([posStat, negStat, boundedUnique], 20);
    expect(posStat.roll!.min).toBe(80);
    expect(negStat.roll!.max).toBe(120);
    expect(boundedUnique.roll!.min).toBe(25);

    applyRollTolerance([posStat, negStat, boundedUnique], 0);
    expect(posStat.roll!.min).toBe(100);
    expect(negStat.roll!.max).toBe(100);
    expect(boundedUnique.roll!.min).toBe(27);
  });

  it("matches the initial tolerance used when each preset was created", () => {
    const rare = { rarity: ItemRarity.Rare, category: ItemCategory.Quiver };
    expect(defaultToleranceFor("filters.preset_pseudo", rare, 10)).toBe(10);
    expect(defaultToleranceFor("filters.preset_base_item", rare, 10)).toBe(2);
    expect(defaultToleranceFor("filters.preset_exact", rare, 1)).toBe(1);
    expect(
      defaultToleranceFor(
        "filters.preset_pseudo",
        { rarity: ItemRarity.Normal, category: ItemCategory.Quiver },
        10,
      ),
    ).toBe(100);
    expect(
      defaultToleranceFor(
        "filters.preset_exact",
        { rarity: ItemRarity.Magic, category: ItemCategory.Tablet },
        10,
      ),
    ).toBe(0);
  });
});
