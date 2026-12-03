<template>
  <div v-if="estimate && currencyInfo" class="estimate-card">
    <div class="flex items-center justify-center gap-1 text-xs text-[#9c968b]">
      <span>{{ t(":estimate_title") }}</span>
      <span
        class="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full border border-[#595348] text-[10px] text-[#9c968b] cursor-help leading-none"
        :title="t(':estimate_help')"
        >?</span
      >
    </div>
    <div class="flex items-center justify-center gap-1.5 my-0.5">
      <span
        class="text-lg font-semibold text-[#f3efe6] tabular-nums leading-tight"
        >≈ {{ estimate.median }}</span
      >
      <img
        v-if="currencyInfo.icon"
        :src="currencyInfo.icon"
        :alt="currencyInfo.label"
        :title="currencyInfo.label"
        class="w-5 h-5 object-contain shrink-0"
      />
      <span v-else class="text-sm text-[#d4cfc5]">{{
        currencyInfo.label
      }}</span>
    </div>
    <div class="flex items-center justify-center gap-3 text-xs text-[#9c968b]">
      <span>
        {{ t(":estimate_range", [estimate.min, estimate.max]) }}
        <span class="text-[#c7c2b8]">{{ currencyInfo.label }}</span>
      </span>
      <span>
        {{ t(":estimate_confidence")
        }}<span :class="confidenceClass">{{ confidenceLabel }}</span>
      </span>
    </div>
    <div
      v-if="estimate.excluded > 0"
      class="text-center text-[11px] text-[#807b72] mt-0.5"
    >
      {{ t(":estimate_mixed", [estimate.excluded]) }}
    </div>
  </div>
</template>

<script lang="ts">
import { computed, defineComponent, PropType } from "vue";
import { useI18nNs } from "@/web/i18n";
import { AppConfig } from "@/web/Config";
import type { PricingResult } from "./pathofexile-trade";
import {
  computePriceEstimate,
  resolveCurrencyDisplay,
} from "./currency-display";

export default defineComponent({
  name: "PriceEstimateCard",
  props: {
    results: {
      type: Array as PropType<Array<PricingResult | undefined>>,
      required: true,
    },
  },
  setup(props) {
    const { t } = useI18nNs("trade_result");
    const estimate = computed(() => computePriceEstimate(props.results));
    const currencyInfo = computed(() =>
      estimate.value
        ? resolveCurrencyDisplay(estimate.value.currency, AppConfig().language)
        : null,
    );

    const confidenceLabel = computed(() => {
      if (!estimate.value) return "";
      switch (estimate.value.confidence) {
        case "high":
          return t(":conf_high");
        case "medium":
          return t(":conf_medium");
        default:
          return t(":conf_low");
      }
    });

    const confidenceClass = computed(() => {
      if (!estimate.value) return "";
      switch (estimate.value.confidence) {
        case "high":
          return "text-green-400 font-medium";
        case "medium":
          return "text-yellow-400 font-medium";
        default:
          return "text-red-400 font-medium";
      }
    });

    return {
      t,
      estimate,
      currencyInfo,
      confidenceLabel,
      confidenceClass,
    };
  },
});
</script>

<style lang="postcss" scoped>
.estimate-card {
  background: linear-gradient(180deg, #1d1c19 0%, #161513 100%);
  border: 1px solid #332e26;
  border-radius: 0.375rem;
  padding: 0.4rem 0.75rem;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.03);
}
</style>
