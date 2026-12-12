<template>
  <div class="px-2 py-2 flex flex-col">
    <!-- 顶部居中物品基础属性胶囊（稀有度、物等、品质、插槽、符文编辑入口） -->
    <div class="relative flex flex-col items-center">
      <div
        class="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 px-6"
      >
        <button
          v-if="
            filters.rarity?.value === 'magic' ||
            filters.rarity?.value === 'normal'
          "
          type="button"
          class="px-2 py-px rounded text-xs font-medium border transition-colors"
          :class="
            filters.rarity.disabled
              ? 'bg-[#1b1a17] border-[#2d2922] text-[#6d685f] hover:border-[#4f493e]'
              : ['bg-[#272521] border-[#3e3930] hover:border-[#635b4c]', rarityTextClass]
          "
          @click="filters.rarity.disabled = !filters.rarity.disabled"
        >
          {{ t("filters.rarity_label") }}: {{ rarityBadgeText }}
        </button>
        <span
          v-else-if="rarityBadgeText"
          class="px-2 py-px rounded text-xs font-medium bg-[#272521] border border-[#3e3930]"
          :class="rarityTextClass"
        >
          {{ t("filters.rarity_label") }}: {{ rarityBadgeText }}
        </span>
        <filter-btn-numeric
          v-if="filters.itemLevel"
          :filter="filters.itemLevel"
          :name="t('item.item_level')"
        />
        <filter-btn-numeric
          v-if="filters.requires?.level"
          :filter="filters.requires?.level"
          :name="t('item.requires_level')"
        />
        <filter-btn-numeric
          v-if="filters.quality"
          :filter="filters.quality"
          :name="t('item.quality')"
        />
        <filter-btn-numeric
          v-if="filters.socketNumber"
          :filter="filters.socketNumber"
          :name="t('item.gem_sockets')"
        />
        <filter-btn-numeric
          v-if="filters.linkedSockets"
          :filter="filters.linkedSockets"
          :name="t('item.linked_sockets')"
        />
        <filter-btn-numeric
          v-if="filters.augmentSockets"
          :filter="filters.augmentSockets"
          :name="t('item.augment_sockets')"
        />
        <filter-btn-numeric
          v-if="filters.whiteSockets"
          :filter="filters.whiteSockets"
          :name="t('item.white_sockets')"
        />
        <filter-btn-numeric
          v-if="filters.gemLevel"
          :filter="filters.gemLevel"
          :name="t('item.gem_level')"
        />
        <filter-btn-numeric
          v-if="filters.mapTier"
          :filter="filters.mapTier"
          :name="t('item.map_tier')"
        />
        <filter-btn-numeric
          v-if="filters.areaLevel"
          :filter="filters.areaLevel"
          :name="t('item.area_level')"
        />
        <filter-btn-numeric
          v-if="filters.stackSize"
          :filter="filters.stackSize"
          :name="t('item.stock')"
        />
        <filter-btn-numeric
          v-if="filters.awardedAscendancyPoints"
          :filter="filters.awardedAscendancyPoints"
          :name="t('item.ascendancy_points')"
        />
        <filter-btn-numeric
          v-if="filters.heistWingsRevealed"
          :filter="filters.heistWingsRevealed"
          :name="t('item.heist_wings_revealed')"
        />
        <filter-btn-numeric
          v-if="filters.sentinelCharge"
          :filter="filters.sentinelCharge"
          :name="t('item.sentinel_charge')"
        />
        <filter-btn-logical
          v-if="filters.mapBlighted"
          readonly
          :filter="{ disabled: false }"
          :text="filters.mapBlighted.value"
        />
        <filter-btn-logical
          v-if="filters.discriminator?.value"
          readonly
          :filter="{ disabled: false }"
          :text="filters.discriminator.value"
        />
        <template v-if="filters.influences">
          <filter-btn-logical
            v-for="influence of filters.influences"
            :key="influence.value"
            :filter="influence"
            :text="influence.value"
            :img="`/images/influence-${influence.value}.png`"
          />
        </template>
        <filter-btn-numeric
          v-if="filters.unidentifiedTier"
          :filter="filters.unidentifiedTier"
          :name="t('item.unidentified_tier')"
        />
        <filter-btn-logical
          v-else-if="filters.unidentified"
          :filter="filters.unidentified"
          :text="t('item.unidentified')"
        />
        <filter-btn-logical
          v-if="filters.veiled"
          :filter="filters.veiled"
          :text="t('item.veiled')"
        />
        <filter-btn-logical
          v-if="filters.foil"
          :filter="filters.foil"
          :text="t('item.foil_unique')"
        />
        <filter-btn-logical
          v-if="filters.ultimatumHint"
          :filter="filters.ultimatumHint"
          :text="t(`item.${filters.ultimatumHint.value.toLowerCase()}`)"
        />
      </div>

      <!-- 符文/催化剂编辑器浮层入口（右上角紧凑图标） -->
      <div
        v-if="showItemEditor !== 'none'"
        class="absolute right-0 top-0 flex items-center justify-center w-7 h-7 rounded bg-[#22201d] border border-[#4a4337] hover:border-[#8c7548] cursor-pointer"
      >
        <popover :delay="[0, 500]" placement="right">
          <template #target>
            <i
              v-if="canHaveCatalyst && !currentCatalyst"
              class="fas fa-question-circle text-[#9c968b] text-base"
            />
            <img
              v-else-if="currentCatalyst"
              :src="currentCatalyst.icon"
              class="max-w-full max-h-full overflow-hidden p-0.5"
            />
            <img
              v-else
              :src="
                item.augmentSockets?.augments.some((a) => a)
                  ? '/images/augments/rune.png'
                  : '/images/augments/empty-socket.png'
              "
              class="max-w-full max-h-full overflow-hidden p-0.5"
            />
          </template>
          <template #content>
            <item-editor-v2 :item="item" />
          </template>
        </popover>
      </div>
    </div>

    <!-- 词缀区 -->
    <template v-if="hasStats">
      <!-- 游戏原味稀有度分割线 + 分层 / 评分微表头 -->
      <div class="my-1.5 flex items-center gap-2">
        <span class="text-[11px] text-[#8a857b] pl-1 shrink-0">{{
          t("filters.tier_col")
        }}</span>
        <div :class="[$style.separator, separatorClass]" class="flex-1" />
        <button
          v-if="hasStats"
          type="button"
          class="text-[11px] text-[#8a857b] hover:text-[#d6d1c6] px-1 shrink-0"
          :title="
            t('filters.selected_some', [totalSelectedMods, stats.length]) +
            ' · ' +
            t('filters.collapse')
          "
          @click="statsVisibility.disabled = !statsVisibility.disabled"
        >
          {{ t("filters.score_col") }}
          <i
            class="fas text-[9px] ml-0.5"
            :class="
              statsVisibility.disabled ? 'fa-chevron-down' : 'fa-chevron-up'
            "
          />
        </button>
      </div>

      <!-- 若存在 3 个及以上预设，展示紧凑预设条 -->
      <div
        v-if="!statsVisibility.disabled && presets.length > 2"
        class="flex justify-center gap-1 mb-1.5"
      >
        <button
          v-for="preset in presets"
          :key="preset.id"
          type="button"
          :class="[$style.presetChip, { [$style.presetActive]: preset.active }]"
          @click="selectPreset(preset.id)"
        >
          {{ t(preset.id) }}
        </button>
      </div>

      <div v-if="!statsVisibility.disabled">
        <form @submit.prevent="handleStatsSubmit" class="flex flex-col gap-1">
          <filter-modifier
            v-for="(filter, idx) of visibleStats"
            :key="'vis/' + idx + '/' + filter.statRef + '/' + filter.text"
            :filter="filter"
            :item="item"
            @submit="handleStatsSubmit"
          />

          <template v-if="showHidden && hiddenStats.length">
            <div class="my-1 border-t border-dashed border-[#332e26]" />
            <filter-modifier
              v-for="(filter, idx) of hiddenStats"
              :key="'hid/' + idx + '/' + filter.statRef + '/' + filter.text"
              :filter="filter"
              :item="item"
              @submit="handleStatsSubmit"
            />
          </template>

          <div
            v-if="
              !visibleStats.length && !hiddenStats.length && !showUnknownMods
            "
            class="py-2 text-center text-xs text-[#8a857b]"
          >
            {{ t("filters.empty") }}
          </div>

          <template v-if="showUnknownMods">
            <unknown-modifier
              v-for="stat of item.unknownModifiers"
              :key="stat.type + '/' + stat.text"
              :stat="stat"
              :item-text="item.rawText"
            />
          </template>

          <template v-if="showMissingFracturedWarning">
            <div
              class="py-1.5 px-2 text-xs text-orange-400 flex items-center justify-center gap-1.5"
            >
              <i class="fas fa-exclamation-triangle" />
              <span>{{ t("Unable to determine fractured stat") }}</span>
            </div>
          </template>
          <input type="submit" class="hidden" />
        </form>

        <!-- 居中展开/收起隐藏词缀按钮 -->
        <div v-if="hiddenStats.length > 0" class="flex justify-center mt-1">
          <button
            type="button"
            class="text-xs text-[#9c968b] hover:text-[#e6e2d8] px-2 py-0.5 rounded hover:bg-[#24221e] transition-colors inline-flex items-center gap-1"
            @click="showHidden = !showHidden"
          >
            <i class="fas fa-sort text-[10px]" />
            <span>{{
              showHidden
                ? t("filters.hide_hidden", [hiddenStats.length])
                : t("filters.show_hidden", [hiddenStats.length])
            }}</span>
          </button>
        </div>
      </div>
    </template>

    <!-- 底部分割线 + 物品状态胶囊（腐化/圣化/复制） -->
    <div
      v-if="hasBottomStatus"
      class="mt-1.5 pt-1.5 border-t border-[#2d2922] flex flex-wrap items-center justify-center gap-2"
    >
      <button
        v-if="filters.corrupted"
        type="button"
        class="px-2.5 py-px rounded text-xs border transition-colors"
        :class="
          corrupted
            ? 'bg-[#3b1f1f] border-[#8c3d3d] text-red-400 font-medium'
            : 'bg-[#2a2824] border-[#4f493e] text-[#c7c2b8] hover:border-[#787062]'
        "
        @click="corrupted = !corrupted"
      >
        {{
          !corrupted
            ? t("item.not_corrupted")
            : filters.corrupted.twice
              ? t("item.twice_corrupted")
              : t("item.corrupted")
        }}
      </button>
      <filter-btn-logical
        v-if="filters.mirrored"
        active
        :filter="filters.mirrored"
        :text="
          t(filters.mirrored.disabled ? 'item.not_mirrored' : 'item.mirrored')
        "
      />
      <filter-btn-logical
        v-if="filters.sanctified"
        active
        :filter="filters.sanctified"
        :text="
          t(
            filters.sanctified.disabled
              ? 'item.not_sanctified'
              : 'item.sanctified',
          )
        "
      />
    </div>

    <!-- PoE Overlay II 底部菱形快捷切换栏：◆ 快速估价   ◇ 宽松 (-10%) -->
    <div
      v-if="hasStats"
      class="mt-2 pt-1.5 border-t border-[#2a2620] flex items-center justify-center gap-4 text-xs"
    >
      <button
        type="button"
        class="inline-flex items-center gap-1.5 transition-colors"
        :class="
          isQuickEvalActive
            ? 'text-[#f3efe6] font-medium'
            : 'text-[#8a857b] hover:text-[#d6d1c6]'
        "
        :title="quickEvalTooltip"
        @click="toggleQuickEval"
      >
        <span :class="$style.diamond" :data-active="isQuickEvalActive" />
        <span>{{ t("filters.quick_eval") }}</span>
      </button>

      <button
        type="button"
        class="inline-flex items-center gap-1.5 transition-colors"
        :class="
          tolerancePct > 0
            ? 'text-[#f3efe6] font-medium'
            : 'text-[#8a857b] hover:text-[#d6d1c6]'
        "
        @click="cycleTolerance"
      >
        <span :class="$style.diamond" :data-active="tolerancePct > 0" />
        <span>{{
          tolerancePct > 0
            ? t("filters.loose_range", [tolerancePct])
            : t("filters.exact_range")
        }}</span>
      </button>
    </div>
  </div>
</template>

<script lang="ts">
import {
  defineComponent,
  watch,
  shallowRef,
  shallowReactive,
  computed,
  PropType,
  useCssModule,
} from "vue";
import { useI18n } from "vue-i18n";
import ItemEditorV2 from "@/web/price-check/item-editor/ItemEditorV2.vue";
import FilterModifier from "./FilterModifier.vue";
import FilterBtnNumeric from "./FilterBtnNumeric.vue";
import FilterBtnLogical from "./FilterBtnLogical.vue";
import UnknownModifier from "./UnknownModifier.vue";
import { ItemFilters, StatFilter } from "./interfaces";
import {
  ParsedItem,
  ItemRarity,
  ItemCategory,
  itemIsModifiable,
} from "@/parser";
import { ModifierType } from "@/parser/modifiers";
import Popover from "@/web/ui/Popover.vue";
import { getItemEditorType } from "../item-editor/item-editor.js";
import { ItemEditorType } from "@/parser/meta.js";
import { CATALYST_TYPES } from "@/assets/data/index.js";
import { AppConfig } from "@/web/Config";
import { PriceCheckWidget } from "@/web/overlay/widgets";
import {
  applyRollTolerance,
  defaultToleranceFor,
  nextToleranceStep,
} from "./overlay-helpers";

export default defineComponent({
  name: "FiltersBlock",
  emits: ["submit", "preset"],
  components: {
    FilterModifier,
    FilterBtnNumeric,
    FilterBtnLogical,
    ItemEditorV2,
    UnknownModifier,
    Popover,
  },
  props: {
    presets: {
      type: Array as PropType<Array<{ id: string; active: boolean }>>,
      required: true,
    },
    filters: {
      type: Object as PropType<ItemFilters>,
      required: true,
    },
    stats: {
      type: Array as PropType<StatFilter[]>,
      required: true,
    },
    item: {
      type: Object as PropType<ParsedItem>,
      required: true,
    },
  },
  setup(props, ctx) {
    const $style = useCssModule();
    const statsVisibility = shallowReactive({ disabled: false });
    const showHidden = shallowRef(false);

    // 每个预设各自记录当前容差：预设的筛选数值是分别创建的，切换预设不能共用同一个标签
    const toleranceByPreset = shallowRef<Record<string, number>>({});
    const activePresetId = computed(
      () => props.presets.find((p) => p.active)?.id ?? "",
    );
    const tolerancePct = computed<number>({
      get() {
        const id = activePresetId.value;
        const saved = toleranceByPreset.value[id];
        if (saved != null) return saved;
        return defaultToleranceFor(
          id,
          props.item,
          AppConfig<PriceCheckWidget>("price-check")?.searchStatRange ?? 10,
        );
      },
      set(value) {
        toleranceByPreset.value = {
          ...toleranceByPreset.value,
          [activePresetId.value]: value,
        };
      },
    });

    watch(
      () => props.item,
      () => {
        showHidden.value = false;
        statsVisibility.disabled = false;
        toleranceByPreset.value = {};
      },
    );

    const visibleStats = computed(() => props.stats.filter((s) => !s.hidden));
    const hiddenStats = computed(() => props.stats.filter((s) => s.hidden));

    const showUnknownMods = computed(
      () =>
        props.item.unknownModifiers.length &&
        props.item.category !== ItemCategory.Sentinel &&
        !(
          props.item.category === ItemCategory.Map &&
          props.item.rarity === ItemRarity.Unique
        ),
    );

    const showItemEditor = computed(() => {
      if (!itemIsModifiable(props.item)) {
        return (props.item.augmentSockets?.augments.length ?? 0) > 0
          ? getItemEditorType(props.item)
          : ItemEditorType.None;
      }
      return getItemEditorType(props.item);
    });

    const corrupted = computed<boolean>({
      get() {
        return props.filters.corrupted!.value;
      },
      set(value) {
        props.filters.corrupted!.value = value;
      },
    });

    const hasBottomStatus = computed(() =>
      Boolean(
        props.filters.corrupted ||
          props.filters.mirrored ||
          props.filters.sanctified,
      ),
    );

    const isQuickEvalActive = computed(() => {
      if (props.presets.length > 1) {
        return props.presets.some(
          (p) => p.id === "filters.preset_pseudo" && p.active,
        );
      }
      return props.stats.some((s) => !s.disabled);
    });

    const { t } = useI18n();

    const quickEvalTooltip = computed(() => {
      if (props.presets.length > 1) {
        const active = props.presets.find((p) => p.active);
        return active ? t("filters.preset_switch_tip", [t(active.id)]) : "";
      }
      return t("filters.quick_eval");
    });

    function toggleQuickEval() {
      if (props.presets.length > 1) {
        const currentIdx = props.presets.findIndex((p) => p.active);
        const nextPreset =
          props.presets[(currentIdx + 1) % props.presets.length];
        if (nextPreset) {
          ctx.emit("preset", nextPreset.id);
        }
        return;
      }
      const anySelected = visibleStats.value.some((s) => !s.disabled);
      for (const s of visibleStats.value) {
        s.disabled = anySelected;
      }
    }

    function cycleTolerance() {
      const next = nextToleranceStep(tolerancePct.value);
      tolerancePct.value = next;
      applyRollTolerance(props.stats, next);
    }

    const rarityBadgeText = computed(() => {
      if (props.filters.rarity?.value === "magic")
        return t("item_rarity.magic");
      if (props.filters.rarity?.value === "normal")
        return t("item_rarity.normal");
      switch (props.item.rarity) {
        case ItemRarity.Unique:
          return t("item_rarity.unique");
        case ItemRarity.Rare:
          return t("item_rarity.rare");
        case ItemRarity.Magic:
          return t("item_rarity.magic");
        default:
          return "";
      }
    });

    const rarityTextClass = computed(() => {
      switch (props.item.rarity) {
        case ItemRarity.Unique:
          return "text-unique";
        case ItemRarity.Rare:
          return "text-rare";
        case ItemRarity.Magic:
          return "text-magic";
        default:
          return "text-normal";
      }
    });

    const separatorClass = computed(() => {
      switch (props.item.rarity) {
        case ItemRarity.Unique:
          return $style.sepUnique;
        case ItemRarity.Magic:
          return $style.sepMagic;
        default:
          return $style.sepRare;
      }
    });

    return {
      t,
      statsVisibility,
      showHidden,
      tolerancePct,
      corrupted,
      hasBottomStatus,
      isQuickEvalActive,
      quickEvalTooltip,
      toggleQuickEval,
      cycleTolerance,
      rarityBadgeText,
      rarityTextClass,
      separatorClass,
      visibleStats,
      hiddenStats,
      totalSelectedMods: computed(
        () => props.stats.filter((stat) => !stat.disabled).length,
      ),
      showUnknownMods,
      hasStats: computed(
        () =>
          props.stats.length ||
          (showUnknownMods.value && props.item.rarity === ItemRarity.Unique) ||
          props.presets.length > 1,
      ),
      handleStatsSubmit() {
        ctx.emit("submit");
      },
      selectPreset(id: string) {
        ctx.emit("preset", id);
      },
      showMissingFracturedWarning: computed(() => {
        return (
          props.item.isFractured &&
          props.presets.some(
            (p) => p.id === "filters.preset_base_item" && p.active,
          ) &&
          !props.item.statsByType.some(
            (calc) => calc.type === ModifierType.Fractured,
          )
        );
      }),
      showItemEditor,
      canHaveCatalyst: computed(() => {
        return (
          props.item.category === ItemCategory.Ring ||
          props.item.category === ItemCategory.Amulet ||
          props.item.category === ItemCategory.Jewel
        );
      }),
      currentCatalyst: computed(() => {
        if (
          !props.item.qualityType ||
          !props.item.quality ||
          showItemEditor.value !== ItemEditorType.Catalyst
        )
          return undefined;

        const catalysts =
          props.item.category === ItemCategory.Jewel
            ? CATALYST_TYPES.Refined
            : CATALYST_TYPES.Normal;

        return catalysts.find((c) => c.tags[1] === props.item.qualityType);
      }),
    };
  },
});
</script>

<style lang="postcss" module>
.separator {
  height: 6px;
  background-position: center;
  background-repeat: no-repeat;
  background-size: 100% 100%;
  opacity: 0.95;
}

.sepRare {
  background-image: url("/images/item-display/separator-rare.png");
}

.sepUnique {
  background-image: url("/images/item-display/separator-unique.png");
}

.sepMagic {
  background-image: url("/images/item-display/separator-magic.png");
}

.presetChip {
  padding: 0.1rem 0.5rem;
  font-size: 0.72rem;
  border-radius: 0.25rem;
  background-color: #22201d;
  border: 1px solid #3a352c;
  color: #a39e93;

  &:hover {
    color: #e6e2d8;
    border-color: #635b4c;
  }
}

.presetActive {
  background-color: #3a3834;
  border-color: #8c7548;
  color: #f3dfb0;
}

.diamond {
  width: 0.6rem;
  height: 0.6rem;
  display: inline-block;
  transform: rotate(45deg);
  border: 1.5px solid #8a857b;
  position: relative;
  transition:
    border-color 0.12s ease,
    background-color 0.12s ease;

  &[data-active="true"] {
    border-color: #e6dfd0;
    background-color: #e6dfd0;
    box-shadow: inset 0 0 0 1.5px #171614;
  }
}
</style>
