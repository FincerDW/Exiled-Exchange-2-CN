import type { Stat } from "@/assets/data";
import { ModifierType } from "@/parser/modifiers";
import { ItemCategory, ItemRarity, type ParsedItem } from "@/parser";
import { FilterTag, INTERNAL_TRADE_IDS, StatFilter } from "./interfaces";
import { percentRoll, percentRollDelta } from "./util";

export type ModTagTone =
  | "explicit"
  | "pseudo"
  | "rune"
  | "desecrated"
  | "fractured"
  | "implicit"
  | "enchant"
  | "crafted"
  | "corrupted"
  | "skill"
  | "property"
  | "any"
  | "not";

export interface ActiveModTag {
  key: ModTagTone;
  labelKey: string;
  tone: ModTagTone;
}

export interface ModScopeOption {
  key: ModTagTone;
  labelKey: string;
  tone: ModTagTone;
  tag: FilterTag;
  tradeIds: string[];
  /** 是否与物品本身该词缀的原生来源一致 */
  isNative: boolean;
}

export interface ModTierBadge {
  label: string;
  tier: number;
  level: "t1" | "t23" | "other";
  generation?: "prefix" | "suffix";
}

export interface RollQuality {
  text: string;
  tier: "high" | "mid" | "low" | "muted";
}

const SCOPE_DEFS: Array<{
  key: keyof Stat["trade"]["ids"];
  tag: FilterTag;
  tone: ModTagTone;
  nativeType: ModifierType;
}> = [
  {
    key: "explicit",
    tag: FilterTag.Explicit,
    tone: "explicit",
    nativeType: ModifierType.Explicit,
  },
  {
    key: "desecrated",
    tag: FilterTag.Desecrated,
    tone: "desecrated",
    nativeType: ModifierType.Desecrated,
  },
  {
    key: "fractured",
    tag: FilterTag.Fractured,
    tone: "fractured",
    nativeType: ModifierType.Fractured,
  },
  {
    key: "rune",
    tag: FilterTag.Augment,
    tone: "rune",
    nativeType: ModifierType.Augment,
  },
  {
    key: "implicit",
    tag: FilterTag.Implicit,
    tone: "implicit",
    nativeType: ModifierType.Implicit,
  },
  {
    key: "enchant",
    tag: FilterTag.Enchant,
    tone: "enchant",
    nativeType: ModifierType.Enchant,
  },
  {
    key: "crafted",
    tag: FilterTag.Crafted,
    tone: "crafted",
    nativeType: ModifierType.Crafted,
  },
];

function tagToTone(tag: FilterTag): ModTagTone {
  switch (tag) {
    case FilterTag.Pseudo:
      return "pseudo";
    case FilterTag.Augment:
    case FilterTag.AddedAugment:
      return "rune";
    case FilterTag.Desecrated:
      return "desecrated";
    case FilterTag.Fractured:
      return "fractured";
    case FilterTag.Implicit:
    case FilterTag.Synthesised:
    case FilterTag.Eldritch:
      return "implicit";
    case FilterTag.Enchant:
      return "enchant";
    case FilterTag.Crafted:
      return "crafted";
    case FilterTag.Corrupted:
    case FilterTag.Mutated:
    case FilterTag.Scourge:
      return "corrupted";
    case FilterTag.Skill:
      return "skill";
    case FilterTag.Property:
      return "property";
    case FilterTag.Not:
      return "not";
    default:
      return "explicit";
  }
}

/** 判断当前 filter.tradeId 是否覆盖了多个不同的交易作用域（即「任意」模式） */
function isAnyScope(filter: StatFilter): boolean {
  if (filter.tradeId.length <= 1) return false;
  const prefixes = new Set(
    filter.tradeId.map((id) => id.split(".")[0]).filter(Boolean),
  );
  return prefixes.size >= 2;
}

export function getActiveModTag(filter: StatFilter): ActiveModTag {
  if (isAnyScope(filter)) {
    return {
      key: "any",
      labelKey: "filters.scope_any",
      tone: "any",
    };
  }
  const tone = tagToTone(filter.tag);
  return {
    key: tone,
    labelKey: `filters.scope_${tone}`,
    tone,
  };
}

/** 返回该词缀可切换的交易作用域选项（类似易刷的外延/亵渎/破碎/符文/任意下拉） */
export function getModScopeOptions(filter: StatFilter): ModScopeOption[] {
  if (
    filter.tag === FilterTag.Property ||
    filter.tag === FilterTag.Pseudo ||
    filter.tag === FilterTag.Skill ||
    filter.tag === FilterTag.Not ||
    filter.not ||
    filter.oils != null ||
    (filter.tradeId[0] != null &&
      (INTERNAL_TRADE_IDS as readonly string[]).includes(filter.tradeId[0]))
  ) {
    return [];
  }

  const idsMap = filter.sources[0]?.stat?.stat?.trade?.ids;
  if (!idsMap) return [];

  const nativeTypes = new Set(filter.sources.map((s) => s.modifier.info.type));
  const options: ModScopeOption[] = [];
  const allUnionIds = new Set<string>();

  for (const def of SCOPE_DEFS) {
    const ids = idsMap[def.key];
    if (!ids?.length) continue;
    for (const id of ids) allUnionIds.add(id);
    const isNative =
      nativeTypes.has(def.nativeType) ||
      (def.nativeType === ModifierType.Augment &&
        nativeTypes.has(ModifierType.AddedAugment));
    options.push({
      key: def.tone,
      labelKey: `filters.scope_${def.tone}`,
      tone: def.tone,
      tag: def.tag,
      tradeIds: [...ids],
      isNative,
    });
  }

  if (options.length < 2) return [];

  options.push({
    key: "any",
    labelKey: "filters.scope_any",
    tone: "any",
    tag: FilterTag.Explicit,
    tradeIds: [...allUnionIds],
    isNative: false,
  });

  return options;
}

export function switchModScope(
  filter: StatFilter,
  option: ModScopeOption,
): void {
  filter.tradeId = [...option.tradeIds];
  if (option.key !== "any") {
    filter.tag = option.tag;
  } else {
    filter.tag = FilterTag.Explicit;
  }
}

/** 提取易刷风格方框等阶徽章（T1 金框 / T2-T3 绿框 / T4+ 灰绿框） */
export function formatModTier(filter: StatFilter): ModTierBadge | null {
  if (
    filter.tag === FilterTag.Property ||
    filter.tag === FilterTag.Pseudo ||
    filter.tag === FilterTag.Augment ||
    filter.tag === FilterTag.AddedAugment ||
    filter.tag === FilterTag.Implicit ||
    filter.tag === FilterTag.Enchant ||
    filter.tag === FilterTag.Skill
  ) {
    return null;
  }

  let bestTier: number | undefined;
  let generation: "prefix" | "suffix" | undefined;

  for (const src of filter.sources) {
    const { tier, generation: gen } = src.modifier.info;
    if (tier == null) continue;
    if (bestTier == null || tier < bestTier) {
      bestTier = tier;
      if (gen === "prefix" || gen === "suffix") {
        generation = gen;
      }
    }
  }

  if (bestTier == null) return null;

  const level: ModTierBadge["level"] =
    bestTier === 1 ? "t1" : bestTier <= 3 ? "t23" : "other";

  return {
    label: `T${bestTier}`,
    tier: bestTier,
    level,
    generation,
  };
}

export function computeRollQuality(filter: StatFilter): RollQuality | null {
  const roll = filter.roll;
  if (!roll || filter.oils) return null;

  const hasVariableSource = filter.sources.some(
    (s) => s.contributes != null && s.contributes.min !== s.contributes.max,
  );
  const hasVariableBounds =
    roll.bounds != null && roll.bounds.min !== roll.bounds.max;

  if (!hasVariableSource && !hasVariableBounds) {
    return { text: "—", tier: "muted" };
  }

  let ratio: number | undefined;
  if (typeof roll.goodness === "number" && Number.isFinite(roll.goodness)) {
    ratio = roll.goodness;
  } else if (roll.bounds && roll.bounds.max > roll.bounds.min) {
    ratio =
      (roll.value - roll.bounds.min) / (roll.bounds.max - roll.bounds.min);
    if (roll.tradeInvert) {
      ratio = 1 - ratio;
    }
  }

  if (ratio == null || !Number.isFinite(ratio)) {
    return null;
  }

  const clamped = Math.max(0, Math.min(1, ratio));
  const pct = Math.round(clamped * 100);
  const tier: RollQuality["tier"] =
    pct >= 85 ? "high" : pct >= 60 ? "mid" : pct >= 30 ? "low" : "muted";
  return { text: `${pct}%`, tier };
}

/** 「宽松」按钮循环的容差档位（%） */
export const TOLERANCE_STEPS = [0, 10, 20] as const;

export function nextToleranceStep(current: number): number {
  return TOLERANCE_STEPS.find((step) => step > current) ?? 0;
}

/**
 * 与 create-stat-filters 创建筛选时使用的初始容差保持一致：
 * 伪属性预设用设置里的范围（普通物品为 100），其余精确预设最多 2%，石板为 0。
 */
export function defaultToleranceFor(
  presetId: string,
  item: Pick<ParsedItem, "rarity" | "category">,
  searchStatRange: number,
): number {
  if (presetId === "filters.preset_pseudo") {
    return item.rarity === ItemRarity.Normal ? 100 : searchStatRange;
  }
  if (item.category === ItemCategory.Tablet) return 0;
  return Math.min(2, searchStatRange);
}

export function applyRollTolerance(stats: StatFilter[], percent: number): void {
  for (const stat of stats) {
    const roll = stat.roll;
    if (!roll || stat.oils) continue;
    if (stat.option != null) continue;

    const minSet = roll.min !== undefined && roll.min !== "";
    const maxSet = roll.max !== undefined && roll.max !== "";
    const bothFixed =
      minSet &&
      maxSet &&
      roll.default.min === roll.value &&
      roll.default.max === roll.value;
    if (bothFixed) continue;

    const computeBound = (dir: -1 | 1): number => {
      if (percent === 0) return roll.value;
      const method = dir < 0 ? Math.floor : Math.ceil;
      const p = dir * percent;
      if (roll.bounds && roll.bounds.max > roll.bounds.min) {
        const deltaVal = percentRollDelta(
          roll.value,
          roll.bounds.max - roll.bounds.min,
          p,
          method,
          roll.dp,
        );
        return dir < 0
          ? Math.max(roll.bounds.min, deltaVal)
          : Math.min(roll.bounds.max, deltaVal);
      }
      return percentRoll(roll.value, p, method, roll.dp);
    };

    const nextMin = computeBound(-1);
    const nextMax = computeBound(1);
    roll.default.min = nextMin;
    roll.default.max = nextMax;

    if (minSet && !maxSet) {
      roll.min = nextMin;
    } else if (maxSet && !minSet) {
      roll.max = nextMax;
    } else if (minSet && maxSet) {
      roll.min = nextMin;
      roll.max = nextMax;
    }
  }
}
