import { describe, expect, it } from "vitest";
import { FilterTag, StatFilter } from "@/web/price-check/filters/interfaces";
import { ModifierType } from "@/parser/modifiers";
import { ItemCategory, ItemRarity } from "@/parser";
import {
  applyRollTolerance,
  computeRollQuality,
  defaultToleranceFor,
  formatModBadge,
  nextToleranceStep,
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
        stat: {} as StatFilter["sources"][number]["stat"],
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

describe("overlay-helpers", () => {
  it("formats P/S tier, multi-source pseudo, implicit, fractured, desecrated, and rune badges", () => {
    expect(formatModBadge(makeStatFilter())).toEqual({
      label: "P1",
      tone: "prefix",
    });

    const multiSuffix = makeStatFilter({
      tag: FilterTag.Pseudo,
      sources: [
        {
          modifier: {
            info: {
              type: ModifierType.Explicit,
              generation: "suffix",
              tier: 8,
              tags: [],
            },
            stats: [],
          },
          stat: {} as StatFilter["sources"][number]["stat"],
        },
        {
          modifier: {
            info: {
              type: ModifierType.Explicit,
              generation: "suffix",
              tier: 8,
              tags: [],
            },
            stats: [],
          },
          stat: {} as StatFilter["sources"][number]["stat"],
        },
      ],
    });
    expect(formatModBadge(multiSuffix)).toEqual({
      label: "S8+S8",
      tone: "suffix",
    });

    expect(formatModBadge(makeStatFilter({ tag: FilterTag.Implicit }))).toEqual(
      { label: "B", tone: "implicit" },
    );

    expect(
      formatModBadge(makeStatFilter({ tag: FilterTag.Fractured })),
    ).toEqual({ label: "F·P1", tone: "fractured" });

    expect(
      formatModBadge(makeStatFilter({ tag: FilterTag.Desecrated })),
    ).toEqual({ label: "D·P1", tone: "desecrated" });

    expect(formatModBadge(makeStatFilter({ tag: FilterTag.Augment }))).toEqual({
      label: "R",
      tone: "rune",
    });

    expect(
      formatModBadge(makeStatFilter({ tag: FilterTag.Property })),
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
