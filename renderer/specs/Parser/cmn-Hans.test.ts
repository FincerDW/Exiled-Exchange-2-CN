import { beforeEach, describe, expect, it } from "vitest";
import { setupTests } from "@specs/vitest.setup";
import { init } from "@/assets/data";
import { ItemCategory, ItemRarity, parseClipboard } from "@/parser";
import { ModifierType } from "@/parser/modifiers";
import { createPresets } from "@/web/price-check/filters/create-presets";
import { createTradeRequest } from "@/web/price-check/trade/pathofexile-trade";

const CN_HEADHUNTER = `物品类别: 腰带
稀有度: 传奇
猎首
重革腰带
--------
需求： 等级 50
--------
物品等级: 80
--------
{ 基底属性 }
晕眩阈值提高 27 (20-30)%
{ 基底属性 — 咒符 }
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
{ 基底属性 — 攻击, 暴击 }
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
});
