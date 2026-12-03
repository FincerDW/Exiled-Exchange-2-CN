<template>
  <div :class="[$style['filter'], { [$style['filterHidden']]: isHidden }]">
    <div v-if="showSourceInfo" :class="$style['mods']">
      <div class="pl-3 py-1" v-for="(source, idx) of filter.sources" :key="idx">
        <source-info :source="source" :filter="filter" />
      </div>
    </div>

    <!-- PoE Overlay II 三栏主行：左 分层(P/S) | 中 居中可点选词缀胶囊 | 右 本地 Roll 评分 -->
    <div class="flex items-center gap-1.5 w-full min-w-0">
      <!-- 左栏：前后缀 + 等阶标识 -->
      <div class="w-14 shrink-0 flex items-center gap-1 text-xs leading-none">
        <span
          v-if="modBadge"
          :class="[$style['badge'], $style[`tone-${modBadge.tone}`]]"
          :title="
            showTag ? t(`filters.tag_${tag.replace('-', '_')}`) : undefined
          "
          >{{ modBadge.label }}</span
        >
        <ui-popover
          v-if="isHidden"
          tag-name="div"
          class="inline-flex"
          placement="right-start"
          boundary="#price-window"
        >
          <template #target>
            <span class="text-[10px] text-[#78736a] cursor-pointer">
              <i
                class="fas fa-eye-slash"
                :class="{ 'faa-ring': !isDisabled }"
              ></i>
            </span>
          </template>
          <template #content>
            <div style="max-width: 18.5rem">{{ hiddenReason }}</div>
          </template>
        </ui-popover>
      </div>

      <!-- 中栏：居中词缀文本按钮（无方框复选框，点击直接高亮胶囊选中） -->
      <div class="flex-1 min-w-0 flex justify-center">
        <button
          type="button"
          :class="[
            $style['modPill'],
            modTextToneClass,
            { [$style['modPillActive']]: !isDisabled },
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
      </div>

      <!-- 右栏：本地 Roll 品质评分（% 或 —） -->
      <div
        class="w-11 shrink-0 text-right text-xs tabular-nums leading-none select-none"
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
  useCssModule,
} from "vue";
import { useI18n } from "vue-i18n";
import UiPopover from "@/web/ui/Popover.vue";
import StatRollSlider from "../../ui/StatRollSlider.vue";
import ItemModifierText from "../../ui/ItemModifierText.vue";
import ModifierAnointment from "./FilterModifierAnointment.vue";
import FilterModifierItemHasEmpty from "./FilterModifierItemHasEmpty.vue";
import { AppConfig } from "@/web/Config";
import {
  ItemCategory,
  itemIsModifiable,
  ItemRarity,
  ParsedItem,
} from "@/parser";
import { FilterTag, StatFilter, INTERNAL_TRADE_IDS } from "./interfaces";
import { ModifierType } from "@/parser/modifiers";
import SourceInfo from "./SourceInfo.vue";
import FilterModifierItemIsElemental from "./FilterModifierItemIsElemental.vue";
import { CLIENT_STRINGS as _$ } from "@/assets/data";
import { computeRollQuality, formatModBadge } from "./overlay-helpers";

export default defineComponent({
  components: {
    ItemModifierText,
    ModifierAnointment,
    FilterModifierItemHasEmpty,
    SourceInfo,
    StatRollSlider,
    UiPopover,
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
      required: true,
    },
  },
  setup(props, ctx) {
    const $style = useCssModule();

    const showTag = computed(
      () =>
        props.filter.tag !== FilterTag.Property &&
        props.filter.tradeId[0] !== "item.has_empty_modifier" &&
        props.item.info.refName !== "Chronicle of Atzoatl" &&
        props.item.info.refName !== "Mirrored Tablet" &&
        props.item.info.refName !== "Filled Coffin" &&
        !(
          props.item.rarity === ItemRarity.Unique &&
          (props.filter.tag === FilterTag.Explicit ||
            props.filter.tag === FilterTag.Pseudo)
        ),
    );

    const modBadge = computed(() => formatModBadge(props.filter));
    const rollQuality = computed(() => computeRollQuality(props.filter));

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

    const { t } = useI18n();

    return {
      t,
      showTag,
      modBadge,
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
      tag: computed(() => props.filter.tag),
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
      isHidden: computed(() => props.filter.hidden != null),
      hiddenReason: computed(() => t(props.filter.hidden!)),
      showSourceInfo: computed(
        () =>
          props.showSources &&
          props.filter.sources.length &&
          (props.filter.option == null ||
            (props.filter.tradeId &&
              props.filter.tradeId.length > 0 &&
              props.filter.tradeId[0] === "item.elemental_dps")) &&
          (props.filter.tag === FilterTag.Pseudo ||
            props.filter.sources.length >= 2 ||
            props.filter.sources[0].modifier.info.name != null ||
            props.filter.sources[0].modifier.info.tier != null ||
            props.filter.sources[0].modifier.info.rank != null),
      ),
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
  padding: 0.22rem 0.5rem;
  display: flex;
  flex-direction: column;
  position: relative;
  border-radius: 0.25rem;
  transition: background-color 0.1s ease;

  &:hover {
    background-color: rgba(255, 255, 255, 0.03);
  }
}

.filterHidden {
  opacity: 0.78;
}

.badge {
  font-size: 0.72rem;
  font-weight: 600;
  letter-spacing: 0.02em;
  white-space: nowrap;
}

.tone-prefix {
  color: #e06c6c;
}
.tone-suffix {
  color: #74a6f7;
}
.tone-implicit {
  color: #c7b07c;
}
.tone-fractured {
  color: #e6c66d;
}
.tone-desecrated {
  color: #73d684;
}
.tone-rune {
  color: #82b8ff;
}
.tone-enchant {
  color: #be94f5;
}
.tone-corrupted {
  color: #e86363;
}
.tone-skill {
  color: #5fd1c5;
}
.tone-pseudo {
  color: #a8b5cf;
}
.tone-neutral {
  color: #9c968b;
}

.modPill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  max-width: 100%;
  min-width: 0;
  padding: 0.1rem 0.45rem;
  border-radius: 0.25rem;
  border: 1px solid transparent;
  line-height: 1.2rem;
  font-size: 0.82rem;
  text-align: center;
  cursor: pointer;
  transition:
    background-color 0.12s ease,
    border-color 0.12s ease,
    color 0.12s ease;

  &:hover {
    background-color: rgba(255, 255, 255, 0.08);
  }
}

.modPillActive {
  background-color: #3d3b37 !important;
  border-color: #787062;
  color: #ffffff !important;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.35);

  :global(.text-gray-200) {
    color: #ffffff !important;
  }
}

.textExplicit {
  color: #a8bee8;
  :global(.text-gray-200) {
    color: #a8bee8;
  }
}
.textImplicit {
  color: #d6c59c;
  :global(.text-gray-200) {
    color: #d6c59c;
  }
}
.textFractured {
  color: #e6c66d;
  :global(.text-gray-200) {
    color: #e6c66d;
  }
}
.textDesecrated {
  color: #7ce08c;
  :global(.text-gray-200) {
    color: #7ce08c;
  }
}
.textAugment {
  color: #8ec5ff;
  :global(.text-gray-200) {
    color: #8ec5ff;
  }
}
.textProperty {
  color: #d8d3c8;
  :global(.text-gray-200) {
    color: #d8d3c8;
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

.mods {
  border-bottom: 2px solid #595246;
  background: linear-gradient(to bottom, #1e1d1a, #141311);
  padding: 0.25rem 0.75rem;
  position: absolute;
  top: 100%;
  left: 0;
  right: 0;
  pointer-events: none;
  z-index: 15;
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.55);
}

.filter:not(:hover) > .mods {
  display: none;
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
