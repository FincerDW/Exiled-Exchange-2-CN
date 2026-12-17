import { beforeEach, describe, expect, it, vi } from "vitest";
import { setupTests } from "@specs/vitest.setup";
import { init, TRADE_ITEM_BY_REF } from "@/assets/data";
import { ItemCategory, ItemRarity, parseClipboard } from "@/parser";
import { ModifierType } from "@/parser/modifiers";
import { createPresets } from "@/web/price-check/filters/create-presets";
import { createFilters } from "@/web/price-check/filters/create-item-filters";
import { createTradeRequest } from "@/web/price-check/trade/pathofexile-trade";
import { createVirtualItem } from "@/parser/ParsedItem";
import { useTradeData } from "@/web/background/TradeData";
import { FilterTag } from "@/web/price-check/filters/interfaces";
import {
  getActiveModTag,
  getModScopeOptions,
} from "@/web/price-check/filters/overlay-helpers";

const CN_HEADHUNTER = `物品类别: 腰带
稀有度: 传奇
猎首
重革腰带
--------
需求： 等级 50
--------
物品等级: 80
--------
{ 基底词缀 }
晕眩阈值提高 27 (20-30)%
{ 基底词缀 — 咒符 }
具有 2 (1-3) 个咒符位
--------
{ 传奇属性 — 属性 }
+32 (20-40) 力量
{ 传奇属性 — 属性 }
+25 (20-40) 敏捷
{ 传奇属性 — 生命 }
+64 (40-60) 生命上限
{ 传奇属性 }
当你击败稀有怪物时，获得它的词缀，持续 60 秒
--------
“骨骼是灵魂的居所，
血肉是精神和世界交流的窗口，推动一切的力量就在心窝。
即使有了这些，失去了头脑就没有自我。”
——冈姆军师拉维安加
--------
被腐化`;

const CN_PLAGUEFINGER = `物品类别: 手套
稀有度: 传奇
毒疫之指
薄纱裹手
--------
品质: +20% (augmented)
闪避值: 15 (augmented)
能量护盾: 10 (augmented)
--------
需求： 等级 50
--------
插槽: S S 
--------
物品等级: 78
--------
你造成的伤害性异常状态强度提高 20% (rune)
你造成的非伤害性异常状态强度提高 30% (rune)
--------
{ 传奇属性 — 闪避, 能量护盾 }
闪避与能量护盾提高 36 (30-50)%
{ 传奇属性 — 攻击, 速度 }
攻击速度提高 6 (4-6)%
{ 传奇属性 }
击中造成的所有伤害作用于中毒强度 — 数值不可调整
{ 传奇属性 — 异常状态 }
击中时有 30 (20-30)% 的几率使目标中毒
--------
溃疡、痂痕和痘疹，索命无数的第三方。
--------
被腐化`;

const CN_RARE_QUIVER = `物品类别: 箭袋
稀有度: 稀有
复仇 寻风矢
贯心箭袋
--------
需求： 等级 64
--------
物品等级: 81
--------
{ 基底词缀 — 攻击, 暴击 }
攻击暴击率提高 29 (20-30)%
--------
{ 前缀属性 "火化的" (等阶：1) — 伤害, 元素, 火焰, 攻击 }
攻击附加 25 (25-29) - 43 (37-45) 基础火焰伤害
{ 前缀属性 "火花的" (等阶：5) — 伤害, 元素, 闪电, 攻击 }
攻击附加 1 - 31 (28-32) 基础闪电伤害
{ 前缀属性 "破空的" (等阶：2) — 伤害 }
弓类技能伤害提高 48 (43-50)%
{ 破碎的 后缀属性 "制箭之" }
所有投射物技能等级 +2
{ 亵渎的 后缀属性 "灭绝之" (等阶：2) — 攻击, 暴击 }
攻击暴击率提高 33 (30-34)%
{ 后缀属性 "消耗之" (等阶：2) — 魔力 }
每击败一名敌人获得 16 (15-20) 点魔力
--------
只能在使用弓时装备。
--------
分裂之物
--------
引路石掉落`;

describe("Simplified Chinese (cmn-Hans) real client parsing & trade requests", () => {
  beforeEach(async () => {
    setupTests({
      language: "cmn-Hans",
      realm: "pc-tencent",
      preferredTradeSite: "default",
    });
    await init("cmn-Hans");
  });

  it("parses real CN Headhunter with all mods, rolls, bounds, and builds CN trade query", () => {
    const res = parseClipboard(CN_HEADHUNTER);
    expect(res.isOk()).toBe(true);
    const item = res._unsafeUnwrap();

    expect(item.rarity).toBe(ItemRarity.Unique);
    expect(item.category).toBe(ItemCategory.Belt);
    expect(item.info.name).toBe("猎首");
    expect(item.info.refName).toBe("Headhunter");
    expect(item.itemLevel).toBe(80);
    expect(item.requires?.level).toBe(50);
    expect(item.isCorrupted).toBeTruthy();
    expect(item.unknownModifiers).toEqual([]);

    const lifeStat = item.statsByType.find(
      (s) => s.stat.ref === "# to maximum Life",
    );
    expect(lifeStat).toBeDefined();
    expect(lifeStat!.sources[0].contributes?.value).toBe(64);
    expect(lifeStat!.sources[0].contributes?.min).toBe(40);
    expect(lifeStat!.sources[0].contributes?.max).toBe(64);

    const presets = createPresets(item, {
      league: "奥杜尔秘符",
      collapseListings: "api",
      activateStockFilter: false,
      searchStatRange: 10,
      useEn: false,
      currency: null,
      listingType: "securable",
      defaultAllSelected: false,
    });
    const req = createTradeRequest(
      presets.presets[0].filters,
      presets.presets[0].stats,
      item,
    );
    expect(req.query.name).toBe("猎首");
    expect(req.query.type).toBe("重革腰带");
    expect(req.query.status.option).toBe("securable");
  });

  it("parses real CN Plaguefinger with runes, quality, defences, and unscalable mod", () => {
    const res = parseClipboard(CN_PLAGUEFINGER);
    expect(res.isOk()).toBe(true);
    const item = res._unsafeUnwrap();

    expect(item.rarity).toBe(ItemRarity.Unique);
    expect(item.category).toBe(ItemCategory.Gloves);
    expect(item.info.name).toBe("毒疫之指");
    expect(item.info.refName).toBe("Plaguefinger");
    expect(item.quality).toBe(20);
    // Unique armour base defences are intentionally cleared by EE2 parseArmour
    expect(item.armourEV).toBeUndefined();
    expect(item.armourES).toBeUndefined();
    expect(item.augmentSockets?.current).toBe(2);
    expect(item.isCorrupted).toBeTruthy();
    expect(item.unknownModifiers).toEqual([]);

    const runeStats = item.statsByType.filter(
      (s) => s.type === ModifierType.Augment,
    );
    expect(runeStats.length).toBe(2);
  });

  it("parses real CN rare quiver with fractured, desecrated, implicit, and damage range mods", () => {
    const res = parseClipboard(CN_RARE_QUIVER);
    expect(res.isOk()).toBe(true);
    const item = res._unsafeUnwrap();

    expect(item.rarity).toBe(ItemRarity.Rare);
    expect(item.category).toBe(ItemCategory.Quiver);
    expect(item.info.name).toBe("贯心箭袋");
    expect(item.info.refName).toBe("Visceral Quiver");
    expect(item.itemLevel).toBe(81);
    expect(item.requires?.level).toBe(64);
    expect(item.isFractured).toBe(true);
    expect(item.unknownModifiers).toEqual([]);

    const fracturedProj = item.statsByType.find(
      (s) =>
        s.type === ModifierType.Fractured &&
        s.stat.ref === "# to Level of all Projectile Skills",
    );
    expect(fracturedProj).toBeDefined();
    expect(fracturedProj!.sources[0].contributes?.value).toBe(2);

    const desecratedCrit = item.statsByType.find(
      (s) =>
        s.type === ModifierType.Desecrated &&
        s.stat.ref === "#% increased Critical Hit Chance for Attacks",
    );
    expect(desecratedCrit).toBeDefined();
    expect(desecratedCrit!.sources[0].contributes?.value).toBe(33);
    expect(desecratedCrit!.sources[0].modifier.info.tier).toBe(2);

    const fireDmg = item.statsByType.find(
      (s) => s.stat.ref === "Adds # to # Fire damage to Attacks",
    );
    expect(fireDmg).toBeDefined();
    expect(fireDmg!.sources[0].contributes?.value).toBe(34);
    expect(fireDmg!.sources[0].modifier.info.tier).toBe(1);

    const presets = createPresets(item, {
      league: "奥杜尔秘符",
      collapseListings: "api",
      activateStockFilter: false,
      searchStatRange: 10,
      useEn: false,
      currency: null,
      listingType: "securable",
      defaultAllSelected: true,
    });
    const req = createTradeRequest(
      presets.presets[0].filters,
      presets.presets[0].stats,
      item,
    );
    expect(req.query.name).toBeUndefined();
    // Rare items default to relaxed category search (armour.quiver), with exact baseType ready in searchExact
    expect(req.query.filters.type_filters?.filters.category?.option).toBe(
      "armour.quiver",
    );
    expect(presets.presets[0].filters.searchExact.baseTypeTrade).toBe(
      "贯心箭袋",
    );
    const flatStatIds = req.query.stats.flatMap((g) =>
      g.filters.map((f) => f.id),
    );
    expect(flatStatIds).toContain("fractured.stat_1202301673");
    expect(flatStatIds).toContain("desecrated.stat_2194114101");
    expect(flatStatIds).toContain("explicit.stat_1573130764");

    // When user switches to exact base type search, sends Chinese base type directly
    presets.presets[0].filters.searchRelaxed!.disabled = true;
    const exactReq = createTradeRequest(
      presets.presets[0].filters,
      presets.presets[0].stats,
      item,
    );
    expect(exactReq.query.type).toBe("贯心箭袋");

    // 筛选面板显示的文字应与游戏原文措辞一致（而不是数据里排在第一位的其他措辞）
    const allStats = presets.presets.flatMap((p) => p.stats);
    const fireFilter = allStats.find(
      (s) => s.statRef === "Adds # to # Fire damage to Attacks",
    );
    expect(fireFilter?.text).toBe("攻击附加 # - # 基础火焰伤害");
  });

  it("parses twice corrupted CN item properly", () => {
    const twiceCorruptedText = CN_HEADHUNTER.replace("被腐化", "双重腐化");
    const res = parseClipboard(twiceCorruptedText);
    expect(res.isOk()).toBe(true);
    const item = res._unsafeUnwrap();
    expect(item.isCorrupted).toEqual({ twice: true });
  });

  it("parses PoE2 1.0 CN unique staff 囚啸之杖 (Screamcatcher) cleanly", () => {
    const CN_SCREAMCATCHER = `物品类别: 长杖
稀有度: 传奇
囚啸之杖
咆哮长杖
--------
需求： 等级 49, 87 (unmet) 智慧
--------
物品等级: 54
--------
获得技能: 等级 13 释出
获得技能: 等级 13 无尽尖啸
--------
{ 传奇属性 }
法术伤害总增 92 (83-97)%
{ 传奇属性 — 属性 }
+30 智慧
{ 传奇属性 — 物理, 施法, 宝石 }
所有物理法术技能等级 +3
{ 传奇属性 }
你造成的减益的减速强度提高 22 (20-30)%
{ 传奇属性 — 伤害, 元素 }
无法造成元素伤害 — 数值不可调整
{ 传奇属性 — 物理 }
被你定身的敌人获得平静 — 数值不可调整
{ 传奇属性 }
定身积蓄值提高 50%
{ 传奇属性 }
你定身目标时，触发永恒尖啸 — 数值不可调整
--------
“收集他们的恐惧、痛苦……还有尖叫。手段不限。
我们要为他的古灵军团打造一件无与伦比的武器。
萨宾，无论付出什么代价，都得让切特斯大帝满意。
否则，取代他们的就是我们。”
- 审判者马雷格罗`;

    const res = parseClipboard(CN_SCREAMCATCHER);
    expect(res.isOk()).toBe(true);
    const item = res._unsafeUnwrap();
    expect(item.rarity).toBe(ItemRarity.Unique);
    expect(item.category).toBe(ItemCategory.Staff);
    expect(item.info.name).toBe("囚啸之杖");
    expect(item.info.refName).toBe("Screamcatcher");
    expect(item.requires).toEqual({ level: 49, str: 0, dex: 0, int: 87 });
    expect(item.unknownModifiers).toEqual([]);

    const presets = createPresets(item, {
      league: "瓦尔克拉斯征服者",
      collapseListings: "api",
      activateStockFilter: false,
      searchStatRange: 10,
      useEn: false,
      currency: null,
      listingType: "securable",
      defaultAllSelected: false,
    });
    const req = createTradeRequest(
      presets.presets[0].filters,
      presets.presets[0].stats,
      item,
    );
    expect(req.query.name).toBe("囚啸之杖");
    expect(req.query.type).toBe("咆哮长杖");
  });

  it("parses PoE2 1.0 CN unique bow 希望之火 (The Flame of Hope) without parse_error", () => {
    const CN_FLAME_OF_HOPE = `物品类别: 弓类
稀有度: 传奇
希望之火
部族弓
--------
品质: +11% (augmented)
物理伤害: 41-61 (augmented)
火焰伤害: 195-492 (fire)
暴击率: 5.00%
每秒攻击次数: 1.33 (augmented)
--------
需求： 等级 50, 89 敏捷
--------
插槽: S S
--------
物品等级: 50
--------
附加 26 - 32 火焰伤害 (rune)
--------
{ 基底词缀 }
目标可以同时受到你造成的 +1 个中毒效果影响
--------
获得技能: 等级 12 炽焰旋涡
--------
{ 传奇属性 — 伤害, 元素, 火焰, 攻击 }
附加 169 (152-195) - 460 (449-517) 火焰伤害
{ 传奇属性 — 攻击, 速度 }
攻击速度提高 16 (13-18)%
{ 传奇属性 — 元素, 火焰, 异常状态 }
使用该战斗武器施加的点燃会扩散至
在 2 米范围内停留 0.5 秒的其他敌人身上
{ 传奇属性 }
修正点燃并使其造成伤害速度更快的词缀同样影响其扩散速度 — 数值不可调整
{ 传奇属性 — 元素, 火焰, 异常状态 }
你造成的点燃的伤害生效速度加快 99 (50-100)%
{ 传奇属性 — 伤害, 元素, 火焰 }
火之化身 — 数值不可调整
--------
“只要还有一缕火苗，我们的阿卡拉就能活下去。
等到再也没有东西可投进火里，
便拿敌人来烧，给我们取暖！”
- 瓦拉煞，凛冬丝克玛`;

    const res = parseClipboard(CN_FLAME_OF_HOPE);
    expect(res.isOk()).toBe(true);
    const item = res._unsafeUnwrap();
    expect(item.rarity).toBe(ItemRarity.Unique);
    expect(item.category).toBe(ItemCategory.Bow);
    expect(item.info.name).toBe("希望之火");
    expect(item.info.refName).toBe("The Flame of Hope");
    // Only unindexed skill "炽焰旋涡" (not yet in trade_cn/stats.json) may remain unknown
    expect(
      item.unknownModifiers.filter((m) => !m.text.includes("炽焰旋涡")),
    ).toEqual([]);

    const presets = createPresets(item, {
      league: "瓦尔克拉斯征服者",
      collapseListings: "api",
      activateStockFilter: false,
      searchStatRange: 10,
      useEn: false,
      currency: null,
      listingType: "securable",
      defaultAllSelected: false,
    });
    const req = createTradeRequest(
      presets.presets[0].filters,
      presets.presets[0].stats,
      item,
    );
    expect(req.query.name).toBe("希望之火");
    expect(req.query.type).toBe("部族弓");
  });

  it("handles live-trade CN unique base resolution and unknown unique base safely", () => {
    const trade = useTradeData();
    const tradeSet = trade.tradeItemData.value as unknown as Set<string>;
    const origHas = tradeSet.has.bind(tradeSet);
    vi.spyOn(tradeSet, "has").mockImplementation(
      (v: string) => v === "临时新传奇 咆哮长杖" || origHas(v),
    );

    const resolved = TRADE_ITEM_BY_REF({
      name: "临时新传奇",
      baseType: "咆哮长杖",
      rarity: ItemRarity.Unique,
      category: ItemCategory.Staff,
    });
    expect(resolved).toBeDefined();
    expect(resolved![0].unique?.base).toBe("Roaring Staff");

    const fallbackUnique = createVirtualItem({
      rarity: ItemRarity.Unique,
      category: ItemCategory.Staff,
      info: {
        name: "未知新传奇",
        refName: "未知新传奇",
        namespace: "UNIQUE",
        icon: "%NOT_FOUND%",
        tags: [],
        w: 1,
        h: 4,
        unique: { base: "未知新底材" },
      },
      rawText: "",
    });
    const filters = createFilters(fallbackUnique, {
      league: "瓦尔克拉斯征服者",
      collapseListings: "api",
      activateStockFilter: false,
      exact: true,
      useEn: false,
      currency: null,
      listingType: "securable",
    });
    expect(filters.searchExact.baseTypeTrade).toBe("未知新底材");
  });

  it("parses PoE2 1.0 CN Waystone Monster Level and adds 8-mod filter", () => {
    const CN_8MOD_WAYSTONE = `物品类别: 引路石
稀有度: 稀有
扭曲之路
引路石（ 14 阶）
--------
怪物等级: 78
复活次数: 1 (augmented)
物品稀有度: +52% (augmented)
怪物群规模: +18% (augmented)
怪物稀有度: +23% (augmented)
引路石掉落几率: +95% (augmented)
--------
物品等级: 82
--------
{ 前缀属性 "强韧" (等阶：1) }
怪物生命总增 20 (20-25)%
{ 前缀属性 "迅捷" (等阶：1) }
怪物的攻击，施法，移动速度提高 12 (10-15)%
{ 前缀属性 "亵渎" (等阶：1) }
怪物造成等同于 17 (15-19)% 伤害的额外混沌伤害
{ 前缀属性 "痛苦" (等阶：1) }
怪物伤害提高 28 (26-30)%
{ 后缀属性 "棱光" (等阶：1) }
+31 (30-34)% 怪物的元素抗性
{ 后缀属性 "侵蚀" (等阶：1) }
玩家周期性受到元素要害诅咒 — 数值不可调整
{ 后缀属性 "护咒" (等阶：1) }
怪物受到的诅咒效果总增 -40 (50-40)%
{ 后缀属性 "分裂" (等阶：2) }
怪物可以发射 2 个额外投射物
--------
可在地图装置中使用，可使你能进入一张地图。引路石只能被使用一次。`;

    const res = parseClipboard(CN_8MOD_WAYSTONE);
    expect(res.isOk()).toBe(true);
    const item = res._unsafeUnwrap();

    expect(item.category).toBe(ItemCategory.Map);
    expect(item.mapTier).toBe(14);
    expect(item.mapRevives).toBe(1);
    expect(item.mapItemRarity).toBe(52);
    expect(item.mapPackSize).toBe(18);
    expect(item.mapMonsterRarity).toBe(23);
    expect(item.mapDropChance).toBe(95);

    const presets = createPresets(item, {
      league: "瓦尔克拉斯征服者",
      collapseListings: "api",
      activateStockFilter: false,
      searchStatRange: 10,
      useEn: false,
      currency: null,
      listingType: "securable",
      defaultAllSelected: false,
    });
    const modCountFilter = presets.presets[0].stats.find(
      (s) => s.statRef === "# Modifiers",
    );
    expect(modCountFilter).toBeDefined();
    expect(modCountFilter!.disabled).toBe(false);
    expect(modCountFilter!.roll?.value).toBe(8);
  });

  it("maps CN Targe shield category to armour.shield for Tencent trade2 API", () => {
    const CN_RARE_TARGE = `物品类别: 圆盾
稀有度: 稀有
赤金 壁垒
金辉圆盾
--------
格挡几率: 25%
护甲: 90
闪避值: 90
--------
物品等级: 80
--------
{ 前缀属性 }
+65 生命上限`;

    const res = parseClipboard(CN_RARE_TARGE);
    expect(res.isOk()).toBe(true);
    const item = res._unsafeUnwrap();
    expect(item.category).toBe(ItemCategory.Targe);

    const presets = createPresets(item, {
      league: "瓦尔克拉斯征服者",
      collapseListings: "api",
      activateStockFilter: false,
      searchStatRange: 10,
      useEn: false,
      currency: null,
      listingType: "securable",
      defaultAllSelected: false,
    });
    const req = createTradeRequest(
      presets.presets[0].filters,
      presets.presets[0].stats,
      item,
    );
    expect(req.query.filters.type_filters?.filters?.category?.option).toBe(
      "armour.shield",
    );
  });

  it("builds NOT cannon filter and renders static not scope badge on CN crossbow", () => {
    const CN_RARE_CROSSBOW = `物品类别: 战弩
稀有度: 稀有
怒火 破甲
合金战弩
--------
物理伤害: 40-80
暴击率: 5.00%
每秒攻击次数: 1.60
装填时间: 0.80 秒
--------
物品等级: 80
--------
{ 前缀属性 }
物理伤害提高 85%`;

    const res = parseClipboard(CN_RARE_CROSSBOW);
    expect(res.isOk()).toBe(true);
    const item = res._unsafeUnwrap();
    expect(item.category).toBe(ItemCategory.Crossbow);

    const presets = createPresets(item, {
      league: "瓦尔克拉斯征服者",
      collapseListings: "api",
      activateStockFilter: false,
      searchStatRange: 10,
      useEn: false,
      currency: null,
      listingType: "securable",
      defaultAllSelected: false,
    });
    const notFilter = presets.presets[0].stats.find((s) => s.not);
    expect(notFilter).toBeDefined();
    expect(notFilter!.tag).toBe(FilterTag.Not);
    expect(getActiveModTag(notFilter!).tone).toBe("not");
    expect(getActiveModTag(notFilter!).labelKey).toBe("filters.scope_not");
    expect(getModScopeOptions(notFilter!)).toEqual([]);

    const req = createTradeRequest(
      presets.presets[0].filters,
      presets.presets[0].stats,
      item,
    );
    const notGroup = req.query.stats.find((g) => g.type === "not");
    expect(notGroup).toBeDefined();
    expect(notGroup!.filters[0].id).toBe("implicit.stat_3663551379");
  });
});
