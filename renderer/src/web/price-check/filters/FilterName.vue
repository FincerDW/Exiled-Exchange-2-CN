<template>
  <button
    type="button"
    class="w-full flex flex-col items-center justify-center text-center select-none transition-opacity"
    :class="[
      $style.banner,
      bannerClass,
      {
        [$style.doubleLine]: Boolean(subtitle),
        [$style.clickable]: Boolean(filters.searchRelaxed),
        [$style.relaxed]: isRelaxed,
      },
    ]"
    :title="filters.searchRelaxed ? t('filters.click_toggle_base') : undefined"
    @click="toggleAccuracy"
  >
    <span
      class="font-semibold tracking-wide truncate max-w-[82%] leading-tight"
      >{{ label }}</span
    >
    <span
      v-if="subtitle"
      class="text-xs opacity-90 truncate max-w-[82%] leading-tight"
      >{{ subtitle }}</span
    >
  </button>
</template>

<script lang="ts">
import { defineComponent, PropType, computed, useCssModule } from "vue";
import { useI18n } from "vue-i18n";
import { ItemRarity, type ParsedItem } from "@/parser";
import type { ItemFilters } from "./interfaces";
import { CATEGORY_TO_TRADE_ID } from "../trade/pathofexile-trade";

export default defineComponent({
  name: "FilterName",
  props: {
    filters: {
      type: Object as PropType<ItemFilters>,
      required: true,
    },
    item: {
      type: Object as PropType<ParsedItem>,
      required: true,
    },
  },
  setup(props) {
    const { t } = useI18n();
    const $style = useCssModule();

    const isRelaxed = computed(() =>
      Boolean(
        props.filters.searchRelaxed && !props.filters.searchRelaxed.disabled,
      ),
    );

    const activeSearch = computed(() =>
      isRelaxed.value
        ? props.filters.searchRelaxed!
        : props.filters.searchExact,
    );

    const label = computed(() => {
      const search = activeSearch.value;
      if (search.name) {
        return search.name;
      }
      if (search.baseType) {
        return search.baseType;
      }
      if (search.category) {
        const tradeId = CATEGORY_TO_TRADE_ID.get(search.category)!;
        return t("item_category.prop", [
          t(`item_category.${tradeId.replace(".", "_")}`),
        ]);
      }
      return "??? Report if you see this text";
    });

    const subtitle = computed(() => {
      const search = activeSearch.value;
      if (search.name && search.baseType && search.baseType !== search.name) {
        return search.baseType;
      }
      return "";
    });

    const bannerClass = computed(() => {
      switch (props.item.rarity) {
        case ItemRarity.Unique:
          return $style.uniqueBanner;
        case ItemRarity.Rare:
          return $style.rareBanner;
        case ItemRarity.Magic:
          return $style.magicBanner;
        default:
          return $style.normalBanner;
      }
    });

    function toggleAccuracy() {
      const { filters } = props;
      if (filters.searchRelaxed) {
        filters.searchRelaxed.disabled = !filters.searchRelaxed.disabled;
      }
    }

    return {
      t,
      label,
      subtitle,
      isRelaxed,
      bannerClass,
      toggleAccuracy,
    };
  },
});
</script>

<style lang="postcss" module>
.banner {
  min-height: 2.35rem;
  padding: 0.2rem 2.75rem;
  font-size: 0.95rem;
  border-top-left-radius: 0.2rem;
  border-top-right-radius: 0.2rem;
  background-position:
    top left,
    top right,
    top center;
  background-repeat: no-repeat, no-repeat, repeat-x;
  background-size:
    auto 100%,
    auto 100%,
    auto 100%;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.doubleLine {
  min-height: 3.1rem;
}

.clickable {
  cursor: pointer;

  &:hover {
    filter: brightness(1.08);
  }
}

.relaxed {
  filter: saturate(0.6) brightness(0.92);
}

.normalBanner {
  @apply text-normal;
  background-image: url("/images/item-display/normal-left.png"),
    url("/images/item-display/normal-right.png"),
    url("/images/item-display/normal-middle.png");
}

.magicBanner {
  @apply text-magic;
  background-image: url("/images/item-display/magic-left.png"),
    url("/images/item-display/magic-right.png"),
    url("/images/item-display/magic-middle.png");
}

.rareBanner {
  @apply text-rare;
  background-image: url("/images/item-display/rare-double-left.png"),
    url("/images/item-display/rare-double-right.png"),
    url("/images/item-display/rare-double-middle.png");
}

.uniqueBanner {
  @apply text-unique;
  background-image: url("/images/item-display/unique-double-left.png"),
    url("/images/item-display/unique-double-right.png"),
    url("/images/item-display/unique-double-middle.png");
}
</style>
