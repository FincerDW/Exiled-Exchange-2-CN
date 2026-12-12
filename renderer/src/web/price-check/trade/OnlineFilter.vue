<template>
  <!-- PoE Overlay II 风格：三列平铺暗色下拉筛选条 -->
  <div v-if="api === 'trade' && byTime" class="grid grid-cols-3 gap-1.5 w-full">
    <select
      v-model="currencyModel"
      :class="[
        $style.flatSelect,
        { [$style.selectActive]: Boolean(filters.trade.currency) },
      ]"
      aria-label="Currency filter"
    >
      <option value="">{{ t(":currency_any") }}</option>
      <option value="exalted">{{ t(":currency_only_exalted") }}</option>
      <option value="divine">{{ t(":currency_only_div") }}</option>
      <option value="exalted_divine">{{ t(":currency_exalted_div") }}</option>
      <option value="chaos">{{ t(":currency_only_chaos") }}</option>
    </select>

    <select
      v-model="filters.trade.listingType"
      :class="$style.flatSelect"
      aria-label="Listing type filter"
    >
      <option value="securable">{{ t("trade_result.instant_buyout") }}</option>
      <option value="available">{{ t("Instant or Online") }}</option>
      <option value="online">{{ t("Online") }}</option>
      <option value="any">{{ t(":offline_toggle") }}</option>
    </select>

    <select
      v-model="listedModel"
      :class="[
        $style.flatSelect,
        { [$style.selectActive]: Boolean(filters.trade.listed) },
      ]"
      aria-label="Listed time filter"
    >
      <option value="">{{ t(":listed_any_time") }}</option>
      <option value="1day">{{ t(":listed_1day") }}</option>
      <option value="3days">{{ t(":listed_3days") }}</option>
      <option value="1week">{{ t(":listed_1week") }}</option>
      <option value="2weeks">{{ t(":listed_2weeks") }}</option>
      <option value="1month">{{ t(":listed_1month") }}</option>
      <option value="2months">{{ t(":listed_2months") }}</option>
    </select>
  </div>

  <!-- 批量交易 / 非时间模式：保留紧凑浮层 -->
  <ui-popover
    v-else
    :delay="[80, null]"
    placement="bottom-start"
    boundary="#price-window"
  >
    <template #target>
      <button
        class="rounded mr-1 px-2 truncate"
        :class="showWarning() ? 'text-orange-400' : 'text-[#9c968b]'"
      >
        <span
          ><i class="fas fa-history"></i>
          {{
            t(
              filters.trade.listingType === "securable"
                ? "Instant"
                : filters.trade.listingType === "any"
                  ? "Offline"
                  : "Online",
            )
          }}</span
        >
        <span v-if="showLeagueName()">, {{ filters.trade.league }}</span>
      </button>
    </template>
    <template #content>
      <div
        class="flex gap-x-8 p-2 bg-[#1a1917] text-[#c7c2b8] border border-[#332e26] rounded"
      >
        <div class="flex flex-col gap-y-1">
          <template v-if="api === 'trade'">
            <ui-radio v-model="filters.trade.listingType" value="available">{{
              t("Instant or Online")
            }}</ui-radio>
            <ui-radio v-model="filters.trade.listingType" value="securable">{{
              t("Instant")
            }}</ui-radio>
            <ui-radio v-model="filters.trade.listingType" value="online">{{
              t("Online")
            }}</ui-radio>
            <ui-radio v-model="filters.trade.listingType" value="any">{{
              t(":offline_toggle")
            }}</ui-radio>
          </template>
          <template v-else>
            <ui-radio
              v-model="filters.trade.listingType"
              value="onlineleague"
              >{{ t(":in_league_toggle") }}</ui-radio
            >
            <ui-radio v-model="filters.trade.listingType" value="online">{{
              t("Online")
            }}</ui-radio>
            <ui-radio v-model="filters.trade.listingType" value="any">{{
              t(":offline_toggle")
            }}</ui-radio>
          </template>
        </div>
        <div class="flex flex-col gap-y-1">
          <ui-radio
            v-for="league of tradeLeagues"
            :key="league.id"
            v-model="filters.trade.league"
            :value="league.id"
            >{{ league.id }}</ui-radio
          >
        </div>
      </div>
    </template>
  </ui-popover>
</template>

<script lang="ts">
import { computed, defineComponent, PropType } from "vue";
import { useI18nNs } from "@/web/i18n";
import UiRadio from "@/web/ui/UiRadio.vue";
import UiPopover from "@/web/ui/Popover.vue";
import type { ItemFilters } from "../filters/interfaces";
import { useLeagues } from "@/web/background/Leagues";

export default defineComponent({
  components: { UiRadio, UiPopover },
  props: {
    filters: {
      type: Object as PropType<ItemFilters>,
      required: true,
    },
    byTime: {
      type: Boolean,
      default: false,
    },
    api: {
      type: String as PropType<"trade" | "bulk">,
      required: true,
    },
  },
  setup(props) {
    const leagues = useLeagues();
    const { t } = useI18nNs("online_filter");

    const currencyModel = computed<string>({
      get() {
        return props.filters.trade.currency ?? "";
      },
      set(val) {
        props.filters.trade.currency = val || null;
      },
    });

    const listedModel = computed<string>({
      get() {
        return props.filters.trade.listed ?? "";
      },
      set(val) {
        props.filters.trade.listed = val || null;
      },
    });

    return {
      t,
      tradeLeagues: leagues.list,
      currencyModel,
      listedModel,
      showLeagueName: () =>
        leagues.selectedId.value !== props.filters.trade.league,
      showWarning: () =>
        Boolean(
          (props.filters.trade.listed &&
            ["1day", "3days", "1week"].includes(props.filters.trade.listed)) ||
            (props.filters.trade.currency &&
              props.filters.trade.currency !== "chaos_divine"),
        ),
    };
  },
});
</script>

<style lang="postcss" module>
.flatSelect {
  background-color: #1e1d1a;
  color: #e3dfd5;
  border: 1px solid #3a362e;
  border-radius: 0.3rem;
  font-size: 0.78rem;
  line-height: 1.25rem;
  padding: 0.25rem 0.45rem;
  width: 100%;
  min-width: 0;
  cursor: pointer;
  transition:
    border-color 0.12s ease,
    background-color 0.12s ease;

  &:hover {
    border-color: #635b4c;
    background-color: #25231f;
  }

  &:focus {
    border-color: #a88e5a;
    outline: none;
  }

  option {
    background-color: #1a1917;
    color: #e3dfd5;
  }
}

.selectActive {
  border-color: #8c7548;
  color: #f3dfb0;
}
</style>
