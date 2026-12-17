<template>
  <div
    :class="[
      $style['filter'],
      {
        [$style['filterActive']]: !isDisabled,
        [$style['filterHidden']]: isHidden,
      },
    ]"
  >
    <!-- 易刷风格左侧栏 + 词缀文本 + 右侧本地 Roll 评分 -->
    <div class="flex items-center gap-1.5 w-full min-w-0">
      <!-- 1) 易刷式彩色中文类型胶囊（支持下拉切换作用域） -->
      <div ref="scopeMenuEl" class="relative shrink-0">
        <button
          v-if="scopeOptions.length > 0"
          type="button"
          :class="[$style['scopeBadge'], $style[`scope-${activeTag.tone}`]]"
          :title="t('filters.scope_switch_tip')"
          @click.stop="scopeMenuOpen = !scopeMenuOpen"
        >
          <span>{{ t(activeTag.labelKey) }}</span>
          <i class="fas fa-chevron-down text-[8px] ml-0.5 opacity-80" />
        </button>
        <span
          v-else
          :class="[
            $style['scopeBadge'],
            $style['scopeStatic'],
            $style[`scope-${activeTag.tone}`],
          ]"
        >
          {{ t(activeTag.labelKey) }}
        </span>

        <!-- 下拉作用域菜单 -->
        <div
          v-if="scopeMenuOpen && scopeOptions.length > 0"
          :class="$style['scopeDropdown']"
          @click.stop
        >
          <button
            v-for="opt of scopeOptions"
            :key="opt.key"
            type="button"
            :class="[
              $style['scopeOption'],
              { [$style['scopeOptionActive']]: opt.key === activeTag.key },
            ]"
            @click="onSelectScope(opt)"
          >
            <span :class="[$style['scopeDot'], $style[`scope-${opt.tone}`]]" />
            <span class="flex-1 text-left">{{ t(opt.labelKey) }}</span>
            <span v-if="opt.isNative" class="text-[10px] text-[#a8997a]">{{
              t("filters.scope_native")
            }}</span>
          </button>
        </div>
      </div>

      <!-- 2) 易刷式行内 ⓘ 信息图标（悬停显示词缀前后缀、来源拆解与隐藏原因） -->
      <div
        v-if="hasInfoTooltip"
        class="relative shrink-0 flex items-center"
        :class="$style['infoTrigger']"
      >
        <span
          class="text-[12px] text-[#7f7a70] hover:text-[#e6dfd0] cursor-help leading-none"
        >
          <i
            :class="
              isHidden
                ? ['fas fa-eye-slash text-[11px]', { 'faa-ring': !isDisabled }]
                : 'fas fa-info-circle'
            "
          />
        </span>
        <div :class="$style['infoCard']">
          <div
            v-if="isHidden"
            class="text-[#f0c45e] text-xs mb-1 pb-1 border-b border-[#332e26]"
          >
            {{ hiddenReason }}
          </div>
          <div
            v-for="(source, idx) of filter.sources"
            :key="idx"
            class="py-0.5 text-xs"
          >
            <source-info :source="source" :filter="filter" />
          </div>
          <div
            v-if="!filter.sources.length && !isHidden"
            class="text-xs text-[#9c968b]"
          >
            {{ t(activeTag.labelKey) }}
          </div>
        </div>
      </div>

      <!-- 3) 易刷式方框等阶徽章 [T1] / [T2] / [T3] -->
      <span
        v-if="modTier"
        :class="[$style['tierBox'], $style[`tier-${modTier.level}`]]"
        :title="tierTooltip"
        >{{ modTier.label }}</span
      >

      <!-- 4) 词缀主体文本按钮（点击直接选中/取消选中） -->
      <button
        type="button"
        :class="[
          $style['modBtn'],
          modTextToneClass,
          { [$style['modBtnActive']]: !isDisabled },
        ]"
        @click="toggleFilter"
      >
        <img
          v-if="showAugmentNotice"
          :src="
            showAugmentNotice === '%NOT_FOUND%'
              ? '/images/404.png'
              : showAugmentNotice
          "
          class="w-4 h-4 shrink-0 mr-1 inline-block align-middle"
        />
        <span class="search-text relative inline-flex min-w-0 max-w-full">
          <span class="truncate"
            ><item-modifier-text
              :text="showShortText ? shortText : text"
              :roll="roll?.value"
          /></span>
          <span class="search-text-full whitespace-pre-wrap"
            ><item-modifier-text :text="text" :roll="roll?.value"
          /></span>
        </span>
        <span
          v-if="showQ20Notice"
          class="ml-1 text-[10px] px-1 rounded bg-[#272521] text-[#a39e93] border border-[#3e3930] shrink-0"
        >
          {{ t("item.prop_quality", [calcQuality]) }}
        </span>
      </button>

      <!-- 5) 右栏：本地 Roll 品质评分（% 或 —） -->
      <div
        class="w-9 shrink-0 text-right text-xs tabular-nums leading-none select-none"
      >
        <span
          v-if="rollQuality"
          :class="$style[`quality-${rollQuality.tier}`]"
          >{{ rollQuality.text }}</span
        >
      </div>
    </div>

    <!-- 选中后展开：紧凑内联 min/max 输入、范围滑块与特殊选项 -->
    <div
      v-if="showExpandedControls"
      class="flex flex-wrap items-center justify-center gap-2 mt-1.5 px-2"
    >
      <div v-if="showInputs" class="flex items-center gap-1">
        <input
          :class="$style['rollInput']"
          :placeholder="t('min')"
          :min="roll?.bounds?.min"
          :max="roll?.bounds?.max"
          :step="changeStep"
          type="number"
          ref="inputMinEl"
          v-model.number="inputMin"
          @focus="inputFocus($event, 'min')"
          @mousedown.right.prevent="clearInput($event, 'min')"
          @mousewheel.stop
        />
        <span class="text-[#78736a] text-xs">–</span>
        <input
          :class="$style['rollInput']"
          :placeholder="t('max')"
          :min="roll?.bounds?.min"
          :max="roll?.bounds?.max"
          :step="changeStep"
          type="number"
          ref="inputMaxEl"
          v-model.number="inputMax"
          @focus="inputFocus($event, 'max')"
          @mousedown.right.prevent="clearInput($event, 'max')"
          @mousewheel.stop
        />
      </div>

      <stat-roll-slider
        v-if="roll && roll.bounds"
        style="width: 10rem"
        v-model="sliderValue"
        :roll="roll.value"
        :dp="roll.dp"
        :bounds="roll.bounds"
      />

      <filter-modifier-item-has-empty
        v-if="tradeId === 'item.has_empty_modifier'"
        :filter="filter"
      />

      <filter-modifier-item-is-elemental
        v-if="tradeId === 'item.elemental_dps'"
        :filter="filter"
      />

      <modifier-anointment v-if="filter.oils" :filter="filter" />
    </div>
  </div>
</template>

<script lang="ts">
import {
  defineComponent,
  PropType,
  computed,
  ref,
  nextTick,
  onBeforeUnmount,
  useCssModule,
  watch,
} from "vue";
import { useI18n } from "vue-i18n";
import StatRollSlider from "../../ui/StatRollSlider.vue";
import ItemModifierText from "../../ui/ItemModifierText.vue";
import ModifierAnointment from "./FilterModifierAnointment.vue";
import FilterModifierItemHasEmpty from "./FilterModifierItemHasEmpty.vue";
import { AppConfig } from "@/web/Config";
import { ItemCategory, itemIsModifiable, ParsedItem } from "@/parser";
import { FilterTag, StatFilter, INTERNAL_TRADE_IDS } from "./interfaces";
import { ModifierType } from "@/parser/modifiers";
import SourceInfo from "./SourceInfo.vue";
import FilterModifierItemIsElemental from "./FilterModifierItemIsElemental.vue";
import { CLIENT_STRINGS as _$ } from "@/assets/data";
import {
  computeRollQuality,
  formatModTier,
  getActiveModTag,
  getModScopeOptions,
  ModScopeOption,
  switchModScope,
} from "./overlay-helpers";

export default defineComponent({
  components: {
    ItemModifierText,
    ModifierAnointment,
    FilterModifierItemHasEmpty,
    SourceInfo,
    StatRollSlider,
    FilterModifierItemIsElemental,
  },
  emits: ["submit"],
  props: {
    filter: {
      type: Object as PropType<StatFilter>,
      required: true,
    },
    item: {
      type: Object as PropType<ParsedItem>,
      required: true,
    },
    showSources: {
      type: Boolean,
      default: false,
    },
  },
  setup(props, ctx) {
    const $style = useCssModule();
    const { t } = useI18n();

    const scopeMenuOpen = ref(false);
    const scopeMenuEl = ref<HTMLElement | null>(null);

    const onDocClick = (e: MouseEvent) => {
      if (scopeMenuEl.value && !scopeMenuEl.value.contains(e.target as Node)) {
        scopeMenuOpen.value = false;
      }
    };

    watch(scopeMenuOpen, (open) => {
      if (open) {
        document.addEventListener("mousedown", onDocClick);
      } else {
        document.removeEventListener("mousedown", onDocClick);
      }
    });

    onBeforeUnmount(() => {
      document.removeEventListener("mousedown", onDocClick);
    });

    const activeTag = computed(() => getActiveModTag(props.filter));
    const scopeOptions = computed(() => getModScopeOptions(props.filter));
    const modTier = computed(() => formatModTier(props.filter));
    const rollQuality = computed(() => computeRollQuality(props.filter));

    const tierTooltip = computed(() => {
      const info = modTier.value;
      if (!info) return undefined;
      const tierStr = t("filters.tier", [info.tier]);
      if (info.generation === "prefix") {
        return `${t("filters.prefix_short")} · ${tierStr}`;
      }
      if (info.generation === "suffix") {
        return `${t("filters.suffix_short")} · ${tierStr}`;
      }
      return tierStr;
    });

    function onSelectScope(opt: ModScopeOption) {
      switchModScope(props.filter, opt);
      scopeMenuOpen.value = false;
    }

    const modTextToneClass = computed(() => {
      if (
        props.filter.tag === FilterTag.Fractured ||
        props.filter.sources.some(
          (s) => s.modifier.info.type === ModifierType.Fractured,
        )
      ) {
        return $style.textFractured;
      }
      if (
        props.filter.tag === FilterTag.Desecrated ||
        props.filter.sources.some(
          (s) => s.modifier.info.type === ModifierType.Desecrated,
        )
      ) {
        return $style.textDesecrated;
      }
      switch (props.filter.tag) {
        case FilterTag.Implicit:
          return $style.textImplicit;
        case FilterTag.Augment:
        case FilterTag.AddedAugment:
        case FilterTag.Crafted:
          return $style.textAugment;
        case FilterTag.Property:
        case FilterTag.Pseudo:
          return $style.textProperty;
        default:
          return $style.textExplicit;
      }
    });

    const showAugmentNotice = computed(() => {
      if (props.filter.editorAdded) {
        return props.filter.editorAdded.icon;
      }
      return false;
    });

    const showQ20Notice = computed(() => {
      return (
        [
          "item.armour",
          "item.evasion_rating",
          "item.energy_shield",
          "item.total_dps",
          "item.physical_dps",
        ].includes(props.filter.tradeId[0]) && itemIsModifiable(props.item)
      );
    });

    const calcQuality = computed(() => Math.max(20, props.item.quality || 0));

    const inputMinEl = ref<HTMLInputElement | null>(null);
    const inputMaxEl = ref<HTMLInputElement | null>(null);

    const sliderValue = computed<Array<number | "" | undefined>>({
      get() {
        const roll = props.filter.roll!;
        return [roll.min, roll.max];
      },
      set(value) {
        if (typeof value[0] === "number") {
          props.filter.roll!.min = value[0];
          nextTick(() => {
            inputMinEl.value?.focus();
          });
        } else if (typeof value[1] === "number") {
          props.filter.roll!.max = value[1];
          nextTick(() => {
            inputMaxEl.value?.focus();
          });
        }
        props.filter.disabled = false;
      },
    });

    function inputFocus(e: FocusEvent, type: "min" | "max") {
      const target = e.target as HTMLInputElement;
      if (target.value === "") {
        if (type === "max") {
          props.filter.roll!.max = props.filter.roll!.default.max;
        } else if (type === "min") {
          props.filter.roll!.min = props.filter.roll!.default.min;
        }
        nextTick(() => {
          target.select();
        });
      } else {
        target.select();
      }
      props.filter.disabled = false;
    }

    function clearInput(e: MouseEvent, which: "min" | "max") {
      const target = e.target as HTMLInputElement;
      if (which === "min") {
        inputMin.value = "";
      } else {
        inputMax.value = "";
      }
      target.focus();
    }

    function toggleFilter(e: MouseEvent) {
      if (e.detail === 0) {
        ctx.emit("submit");
      } else {
        props.filter.disabled = !props.filter.disabled;
      }
    }

    const text = computed(() => {
      if (
        !(INTERNAL_TRADE_IDS as readonly string[]).includes(
          props.filter.tradeId[0],
        )
      ) {
        return props.filter.text;
      } else {
        return t(props.filter.tradeId[0], ["#", "#"]);
      }
    });

    const inputMin = computed({
      get(): number | "" {
        return props.filter.roll!.min!;
      },
      set(value: "" | number) {
        props.filter.roll!.min = value;
      },
    });
    const inputMax = computed({
      get(): number | "" {
        return props.filter.roll!.max!;
      },
      set(value: "" | number) {
        props.filter.roll!.max = value;
      },
    });

    const tradeId = computed(() => {
      if (props.filter.tradeId.length > 0) {
        return props.filter.tradeId[0];
      }
      return undefined;
    });

    const showInputs = computed(
      () => props.filter.roll != null && !props.filter.oils,
    );

    const showExpandedControls = computed(
      () =>
        !props.filter.disabled &&
        (showInputs.value ||
          Boolean(props.filter.oils) ||
          tradeId.value === "item.has_empty_modifier" ||
          tradeId.value === "item.elemental_dps"),
    );

    const isHidden = computed(() => props.filter.hidden != null);
    const hasInfoTooltip = computed(
      () => isHidden.value || props.filter.sources.length > 0,
    );

    return {
      t,
      scopeMenuOpen,
      scopeMenuEl,
      activeTag,
      scopeOptions,
      modTier,
      tierTooltip,
      onSelectScope,
      rollQuality,
      modTextToneClass,
      showAugmentNotice,
      showQ20Notice,
      calcQuality,
      inputMinEl,
      inputMaxEl,
      sliderValue,
      inputMin,
      inputMax,
      changeStep: computed(() => (props.filter.roll!.dp ? 0.01 : 1)),
      showInputs,
      showExpandedControls,
      fontSize: computed(() => AppConfig().fontSize),
      isDisabled: computed(() => props.filter.disabled),
      shortText: computed(() => {
        if (
          props.item.category === ItemCategory.Jewel &&
          props.item.info.refName.startsWith("Time-Lost")
        ) {
          const raw = text.value;
          const templates = [
            _$.TIMELESS_SMALL_PASSIVES,
            _$.TIMELESS_NOTABLE_PASSIVES,
          ];
          for (const template of templates) {
            const escaped = template.replace("{0}", "(.*)");
            const regex = new RegExp("^" + escaped + "$");
            const match = raw.match(regex);
            if (match) return match[1];
          }
        } else if (text.value.startsWith(_$.GRANTS_SKILL)) {
          return text.value.slice(_$.GRANTS_SKILL.length);
        }
        return text.value;
      }),
      text,
      roll: computed(() => props.filter.roll),
      isHidden,
      hasInfoTooltip,
      hiddenReason: computed(() => t(props.filter.hidden!)),
      inputFocus,
      clearInput,
      toggleFilter,
      showShortText: computed(
        () =>
          (props.item.category === ItemCategory.Jewel &&
            props.item.info.refName.startsWith("Time-Lost")) ||
          text.value.startsWith(_$.GRANTS_SKILL),
      ),
      tradeId,
    };
  },
});
</script>

<style lang="postcss" module>
.filter {
  padding: 0.2rem 0.4rem;
  display: flex;
  flex-direction: column;
  position: relative;
  border-radius: 0.25rem;
  border: 1px solid rgba(255, 255, 255, 0.05);
  background-color: #1c1b18;
  transition:
    background-color 0.12s ease,
    border-color 0.12s ease;

  &:hover {
    background-color: #24231f;
    border-color: #3d382f;
  }
}

.filterActive {
  background-color: #2a2316 !important;
  border-color: #9e7a34 !important;
  box-shadow: inset 0 0 0 1px rgba(230, 184, 76, 0.15);
}

.filterHidden {
  opacity: 0.78;
}

/* 易刷风格彩色中文类型胶囊 */
.scopeBadge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 3.1rem;
  height: 1.32rem;
  padding: 0 0.35rem;
  border-radius: 0.22rem;
  border: 1px solid transparent;
  font-size: 0.72rem;
  font-weight: 500;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition:
    filter 0.12s ease,
    border-color 0.12s ease;

  &:hover {
    filter: brightness(1.16);
  }
}

.scopeStatic {
  cursor: default;

  &:hover {
    filter: none;
  }
}

.scope-explicit {
  background-color: #233144;
  border-color: #415a7d;
  color: #c2daf7;
}
.scope-pseudo {
  background-color: #4b2d6e;
  border-color: #7d4eb3;
  color: #ebdeff;
}
.scope-rune {
  background-color: #183b42;
  border-color: #2f7585;
  color: #9ce8f7;
}
.scope-desecrated {
  background-color: #1c382c;
  border-color: #3b7859;
  color: #96eab9;
}
.scope-fractured {
  background-color: #423315;
  border-color: #a38030;
  color: #f7dc88;
}
.scope-implicit {
  background-color: #3b2f1c;
  border-color: #786036;
  color: #ebd29b;
}
.scope-enchant {
  background-color: #3a234c;
  border-color: #734499;
  color: #dfb8ff;
}
.scope-crafted {
  background-color: #1e3352;
  border-color: #3b649e;
  color: #a8cfff;
}
.scope-corrupted {
  background-color: #451d23;
  border-color: #8f3844;
  color: #f5a9b4;
}
.scope-skill {
  background-color: #1a3845;
  border-color: #35708a;
  color: #9de0f7;
}
.scope-property {
  background-color: #2b2925;
  border-color: #4f4a41;
  color: #c7c2b8;
}
.scope-any {
  background-color: #33302a;
  border-color: #70685a;
  color: #f0e8d8;
}
.scope-not {
  background-color: #141210;
  border-color: #a8551f;
  color: #fb923c;
}

.scopeDropdown {
  position: absolute;
  top: calc(100% + 2px);
  left: 0;
  min-width: 6.4rem;
  background-color: #1b1a17;
  border: 1px solid #4d4538;
  border-radius: 0.28rem;
  padding: 0.2rem;
  z-index: 30;
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.7);
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.scopeOption {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.22rem 0.4rem;
  border-radius: 0.2rem;
  font-size: 0.74rem;
  color: #d6d1c6;
  white-space: nowrap;

  &:hover {
    background-color: #2d2a24;
    color: #ffffff;
  }
}

.scopeOptionActive {
  background-color: #383228;
  color: #f7dc88;
  font-weight: 600;
}

.scopeDot {
  width: 0.5rem;
  height: 0.5rem;
  border-radius: 0.12rem;
  border-width: 1px;
  border-style: solid;
  flex-shrink: 0;
}

/* 易刷风格行内 ⓘ 信息浮层 */
.infoTrigger {
  &:hover .infoCard {
    display: block;
  }
}

.infoCard {
  display: none;
  position: absolute;
  left: 0;
  top: calc(100% + 4px);
  min-width: 15rem;
  max-width: 21rem;
  background: linear-gradient(to bottom, #201f1b, #151412);
  border: 1px solid #595040;
  border-radius: 0.3rem;
  padding: 0.4rem 0.55rem;
  z-index: 25;
  pointer-events: none;
  box-shadow: 0 8px 22px rgba(0, 0, 0, 0.75);
}

/* 易刷风格方框等阶徽章 [T1] / [T2] / [T3] */
.tierBox {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 1.5rem;
  height: 1.25rem;
  padding: 0 0.24rem;
  border-radius: 0.2rem;
  border-width: 1px;
  border-style: solid;
  font-size: 0.7rem;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
  flex-shrink: 0;
}

.tier-t1 {
  background-color: #362a10;
  border-color: #d4a63f;
  color: #f7da7c;
}

.tier-t23 {
  background-color: #142e1e;
  border-color: #3fa362;
  color: #6ee398;
}

.tier-other {
  background-color: #1f2421;
  border-color: #4b5951;
  color: #9bb0a3;
}

/* 词缀主体文本按钮 */
.modBtn {
  flex: 1 1 0%;
  min-width: 0;
  display: inline-flex;
  align-items: center;
  text-align: left;
  padding: 0.06rem 0.25rem;
  border-radius: 0.2rem;
  line-height: 1.2rem;
  font-size: 0.82rem;
  cursor: pointer;
}

.modBtnActive {
  color: #ffefc4 !important;

  :global(.text-gray-200) {
    color: #ffefc4 !important;
  }
}

.textExplicit {
  color: #d6d1c6;
  :global(.text-gray-200) {
    color: #d6d1c6;
  }
}
.textImplicit {
  color: #ebd29b;
  :global(.text-gray-200) {
    color: #ebd29b;
  }
}
.textFractured {
  color: #f0cf73;
  :global(.text-gray-200) {
    color: #f0cf73;
  }
}
.textDesecrated {
  color: #8ce3a4;
  :global(.text-gray-200) {
    color: #8ce3a4;
  }
}
.textAugment {
  color: #9ce2f7;
  :global(.text-gray-200) {
    color: #9ce2f7;
  }
}
.textProperty {
  color: #e6e1d6;
  :global(.text-gray-200) {
    color: #e6e1d6;
  }
}

.quality-high {
  color: #f0c45e;
  font-weight: 600;
}
.quality-mid {
  color: #7cd992;
}
.quality-low {
  color: #a8a39a;
}
.quality-muted {
  color: #6b665d;
}

.rollInput {
  background-color: #141311;
  color: #f0ece3;
  text-align: center;
  width: 3.1rem;
  padding: 0.08rem 0.25rem;
  font-size: 0.75rem;
  border-radius: 0.2rem;
  border: 1px solid #3c372e;

  &::placeholder {
    color: #6b665d;
    font-size: 0.72rem;
  }

  &:focus {
    border-color: #a88e5a;
    cursor: none;
  }
}
</style>

<style lang="postcss">
.search-text-full {
  position: absolute;
  left: 0px;
  right: 0px;
  top: 0px;
  padding: 0.08rem 0.35rem;
  border-radius: 0.2rem;
  z-index: 12;

  .search-text:not(:hover) & {
    display: none;
  }

  .search-text:hover & {
    background-color: #2b2925;
    border: 1px solid #595246;
    color: #f5f2ea;
  }
}

.truncate-start {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  direction: rtl;
}
.truncate-start:after {
  position: absolute;
  left: 0px;
  content: "...";
}
</style>
