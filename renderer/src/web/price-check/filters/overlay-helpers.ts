import { ModifierType } from "@/parser/modifiers";
import { ItemCategory, ItemRarity, type ParsedItem } from "@/parser";
import { FilterTag, StatFilter } from "./interfaces";
import { percentRoll, percentRollDelta } from "./util";

export type ModBadgeTone =
  | "prefix"
  | "suffix"
  | "implicit"
  | "fractured"
  | "desecrated"
  | "rune"
  | "enchant"
  | "corrupted"
  | "skill"
  | "pseudo"
  | "neutral";

export interface ModBadge {
  label: string;
  tone: ModBadgeTone;
}

export interface RollQuality {
  text: string;
  tier: "high" | "mid" | "low" | "muted";
}

export function formatModBadge(filter: StatFilter): ModBadge | null {
  switch (filter.tag) {
    case FilterTag.Property:
      return null;
    case FilterTag.Implicit:
    case FilterTag.Synthesised:
    case FilterTag.Eldritch:
      return { label: "B", tone: "implicit" };
    case FilterTag.Augment:
    case FilterTag.AddedAugment:
      return { label: "R", tone: "rune" };
    case FilterTag.Enchant:
      return { label: "E", tone: "enchant" };
    case FilterTag.Corrupted:
    case FilterTag.Mutated:
    case FilterTag.Scourge:
      return { label: "C", tone: "corrupted" };
    case FilterTag.Skill:
      return { label: "SK", tone: "skill" };
    default:
      break;
  }

  const parts: string[] = [];
  let hasPrefix = false;
  let hasSuffix = false;

  for (const src of filter.sources) {
    const { generation, tier } = src.modifier.info;
    if (generation === "prefix") {
      hasPrefix = true;
      parts.push(tier != null ? `P${tier}` : "P");
    } else if (generation === "suffix") {
      hasSuffix = true;
      parts.push(tier != null ? `S${tier}` : "S");
    } else if (tier != null) {
      parts.push(`T${tier}`);
    }
  }

  const compactParts = parts.slice(0, 2);
  const joined = compactParts.join("+");
  const isFractured =
    filter.tag === FilterTag.Fractured ||
    filter.sources.some((s) => s.modifier.info.type === ModifierType.Fractured);
  const isDesecrated =
    filter.tag === FilterTag.Desecrated ||
    filter.sources.some(
      (s) => s.modifier.info.type === ModifierType.Desecrated,
    );

  if (isFractured) {
    return {
      label: joined ? `F·${joined}` : "F",
      tone: "fractured",
    };
  }

  if (isDesecrated) {
    return {
      label: joined ? `D·${joined}` : "D",
      tone: "desecrated",
    };
  }

  if (compactParts.length > 0) {
    const tone: ModBadgeTone =
      hasPrefix && !hasSuffix
        ? "prefix"
        : hasSuffix && !hasPrefix
          ? "suffix"
          : "pseudo";
    return { label: joined, tone };
  }

  if (filter.tag === FilterTag.Pseudo) {
    return { label: "∑", tone: "pseudo" };
  }

  if (filter.tag === FilterTag.Crafted) {
    return { label: "CR", tone: "rune" };
  }

  return null;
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
