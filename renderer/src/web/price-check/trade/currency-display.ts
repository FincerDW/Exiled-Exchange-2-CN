import { ITEM_BY_REF, TRADE_TAG_TO_REF } from "@/assets/data";
import type { PricingResult } from "./pathofexile-trade";

const LOCAL_ICONS: Record<string, string> = {
  exalted: "/images/exa.png",
  divine: "/images/divine.png",
  chaos: "/images/chaos.png",
  annul: "/images/annul.png",
  wisdom: "/images/wisdom.png",
};

const CONVERTED_TO_TAG: Record<string, string> = {
  "G. transmute": "greater-orb-of-transmutation",
  "P. transmute": "perfect-orb-of-transmutation",
  "G. aug": "greater-orb-of-augmentation",
  "P. aug": "perfect-orb-of-augmentation",
  "G. chaos": "greater-chaos-orb",
  "P. chaos": "perfect-chaos-orb",
  "G. regal": "greater-regal-orb",
  "P. regal": "perfect-regal-orb",
  "G. exalted": "greater-exalted-orb",
  "P. exalted": "perfect-exalted-orb",
};

// 仅在游戏数据（items.ndjson）里找不到对应通货时使用的兜底名称
const CN_FALLBACK_LABELS: Record<string, string> = {
  "exalted": "崇高石",
  "divine": "神圣石",
  "chaos": "混沌石",
  "regal": "富豪石",
  "alch": "点金石",
  "vaal": "瓦尔宝珠",
  "annul": "剥离石",
  "mirror": "卡兰德的魔镜",
  "aug": "增幅石",
  "transmute": "蜕变石",
  "chance": "机会石",
  "wisdom": "知识卷轴",
  "G. exalted": "高阶崇高石",
  "P. exalted": "完美崇高石",
  "G. chaos": "高阶混沌石",
  "P. chaos": "完美混沌石",
  "G. regal": "高阶富豪石",
  "P. regal": "完美富豪石",
  "G. aug": "高阶增幅石",
  "P. aug": "完美增幅石",
  "G. transmute": "高阶蜕变石",
  "P. transmute": "完美蜕变石",
};

const TW_FALLBACK_LABELS: Record<string, string> = {
  exalted: "崇高石",
  divine: "神聖石",
  chaos: "混沌石",
  regal: "富豪石",
  alch: "點金石",
  vaal: "瓦爾寶珠",
  annul: "無效石",
  mirror: "魔鏡",
  aug: "增幅石",
  transmute: "蛻變石",
  chance: "機會石",
};

export function resolveCurrencyDisplay(
  currencyId: string,
  lang: string,
): { icon?: string; label: string } {
  const tag = CONVERTED_TO_TAG[currencyId] ?? currencyId;
  let icon = LOCAL_ICONS[tag];
  let localizedItemName: string | undefined;
  const refName = TRADE_TAG_TO_REF.get(tag);
  if (refName) {
    const found = ITEM_BY_REF("ITEM", refName)?.[0];
    if (found) {
      if (!icon && found.icon && found.icon !== "%NOT_FOUND%") {
        icon = found.icon;
      }
      if (found.name) {
        localizedItemName = found.name;
      }
    }
  }
  // 中文界面优先使用游戏数据里的官方名称，找不到再用兜底表
  const label =
    lang === "cmn-Hans"
      ? (localizedItemName ?? CN_FALLBACK_LABELS[currencyId] ?? currencyId)
      : lang === "cmn-Hant"
        ? (localizedItemName ?? TW_FALLBACK_LABELS[currencyId] ?? currencyId)
        : currencyId;
  return { icon, label };
}

export interface PriceEstimate {
  currency: string;
  median: number;
  min: number;
  max: number;
  count: number;
  /** 有效挂单中未计入估价的条数（其他通货且无法换算） */
  excluded: number;
  /** 是否使用了换算后的价格 */
  normalized: boolean;
  confidence: "high" | "medium" | "low";
}

function roundEstimate(value: number): number {
  if (value >= 100) return Math.round(value);
  if (value >= 10) return Math.round(value * 10) / 10;
  return Math.round(value * 100) / 100;
}

const NORMALIZED_ID_TO_TAG: Record<string, string> = {
  exalted: "exalted",
  chaos: "chaos",
  div: "divine",
};

/** 换算价覆盖率达到该比例才使用换算价 */
const NORMALIZED_MIN_COVERAGE = 0.8;

function downgrade(
  conf: PriceEstimate["confidence"],
): PriceEstimate["confidence"] {
  return conf === "high" ? "medium" : "low";
}

export function computePriceEstimate(
  results: Array<PricingResult | undefined>,
): PriceEstimate | null {
  const valid = results.filter(
    (r): r is PricingResult =>
      r != null &&
      !r.gone &&
      Number.isFinite(r.priceAmount) &&
      r.priceAmount > 0 &&
      Boolean(r.priceCurrency) &&
      r.priceCurrency !== "no price",
  );
  if (!valid.length) return null;

  let currency = "";
  let amounts: number[] = [];
  let normalized = false;

  // 1) 优先使用换算价（国际服有 poe.ninja 汇率时可用）：要求覆盖率足够且换算到同一种通货
  const withNormalized = valid.filter((r) => {
    const n = Number(r.normalizedPrice);
    return r.normalizedPriceCurrency && Number.isFinite(n) && n > 0;
  });
  const normalizedIds = new Set(
    withNormalized.map((r) => r.normalizedPriceCurrency!.id),
  );
  if (
    withNormalized.length >= valid.length * NORMALIZED_MIN_COVERAGE &&
    normalizedIds.size === 1
  ) {
    const id = [...normalizedIds][0];
    currency = NORMALIZED_ID_TO_TAG[id] ?? id;
    amounts = withNormalized.map((r) => Number(r.normalizedPrice));
    normalized = true;
  } else {
    // 2) 无法统一换算（如国服没有汇率）：按挂单最多的通货统计
    const byCurrency = new Map<string, number[]>();
    for (const r of valid) {
      const arr = byCurrency.get(r.priceCurrency) ?? [];
      arr.push(r.priceAmount);
      byCurrency.set(r.priceCurrency, arr);
    }
    // 数量相同时优先 divine > exalted > chaos
    const priority: Record<string, number> = {
      divine: 3,
      exalted: 2,
      chaos: 1,
    };
    for (const [curr, list] of byCurrency.entries()) {
      if (
        list.length > amounts.length ||
        (list.length === amounts.length &&
          (priority[curr] ?? 0) > (priority[currency] ?? 0))
      ) {
        currency = curr;
        amounts = list;
      }
    }
  }

  const sorted = [...amounts].sort((a, b) => a - b);
  const n = sorted.length;
  // 样本足够时两端各去掉 1 个极值
  const trimmed = n >= 6 ? sorted.slice(1, n - 1) : sorted;
  const mid = Math.floor(trimmed.length / 2);
  const medianRaw =
    trimmed.length % 2 === 1
      ? trimmed[mid]
      : (trimmed[mid - 1] + trimmed[mid]) / 2;

  const p20 = sorted[Math.floor((n - 1) * 0.2)];
  const p80 = sorted[Math.floor((n - 1) * 0.8)];
  const spreadRatio = medianRaw > 0 ? (p80 - p20) / medianRaw : 1;

  let confidence: PriceEstimate["confidence"] = "low";
  if (n >= 10 && spreadRatio <= 0.75) {
    confidence = "high";
  } else if (n >= 4 && spreadRatio <= 1.5) {
    confidence = "medium";
  }

  // 有相当比例的挂单没计入（其他通货），估价代表性下降
  const share = n / valid.length;
  if (share < 0.5) {
    confidence = "low";
  } else if (share < 0.7) {
    confidence = downgrade(confidence);
  }

  return {
    currency,
    median: roundEstimate(medianRaw),
    min: roundEstimate(p20),
    max: roundEstimate(p80),
    count: n,
    excluded: valid.length - n,
    normalized,
    confidence,
  };
}
