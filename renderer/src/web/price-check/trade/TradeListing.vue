<template>
  <div v-if="!error" class="layout-column min-h-0" style="height: auto">
    <!-- 实盘参考估价卡 -->
    <price-estimate-card
      v-if="list && rawGroupedResults.length"
      :results="rawGroupedResults"
      class="mb-2"
    />

    <!-- 结果状态栏：左 数量 | 中 官方结果链接 | 右 刷新 -->
    <div class="mb-1.5 flex items-center justify-between px-1 text-xs">
      <div
        class="text-[#9c968b] tabular-nums min-w-[3.5rem]"
        :title="t(':loaded_tip')"
      >
        <span v-if="!list" class="text-[#6b665d]">...</span>
        <span v-else
          >{{ loadedCount }}/{{ list.total }}{{ list.inexact ? "+" : "" }}</span
        >
      </div>
      <div v-if="list" class="flex items-center gap-1 min-w-0">
        <button
          type="button"
          class="text-[#d6d1c6] hover:text-[#f3dfb0] underline truncate transition-colors"
          @click="openPreferredTradeLink"
        >
          {{ t(":results_from", [tradeHost]) }}
        </button>
        <button
          v-if="builtinBrowser"
          type="button"
          class="text-[#807b72] hover:text-[#e3dfd5] px-0.5"
          :title="t(':trade')"
          @click="openExternalTradeLink"
        >
          <i class="fas fa-external-link-alt text-[10px]" />
        </button>
      </div>
      <div v-else class="text-[#6b665d]">{{ tradeHost }}</div>
      <div class="flex items-center justify-end min-w-[3.5rem]">
        <button
          type="button"
          class="text-[#a39e93] hover:text-[#f3dfb0] px-1.5 py-0.5 rounded hover:bg-[#2a2824] transition-colors"
          :title="t(':refresh_results')"
          @click="execSearch"
        >
          <i class="fas fa-sync-alt text-xs" />
        </button>
      </div>
    </div>

    <!-- 三列平铺快捷下拉筛选栏 -->
    <online-filter
      :by-time="true"
      :filters="filters"
      api="trade"
      class="mb-2"
    />

    <!-- 融合版挂单列表（小眼睛 + 价格图标 + 即刻购买 + 中文时间） -->
    <div
      class="layout-column overflow-y-auto overflow-x-hidden rounded border border-[#2c2924] bg-[#141311]"
    >
      <table class="overlay-trade-table w-full border-collapse">
        <thead>
          <tr class="text-left">
            <th class="trade-table-heading w-7">
              <div class="px-1">&nbsp;</div>
            </th>
            <th class="trade-table-heading">
              <div class="px-2">{{ t(":price") }}</div>
            </th>
            <th v-if="item.stackSize" class="trade-table-heading">
              <div class="px-1.5 text-right">{{ t(":stock") }}</div>
            </th>
            <th v-if="filters.itemLevel" class="trade-table-heading">
              <div class="px-1.5 text-right">{{ t(":item_level") }}</div>
            </th>
            <th
              v-if="isGem || item.category === ItemCategory.UncutGem"
              class="trade-table-heading"
            >
              <div class="px-1.5 text-right">{{ t(":gem_level") }}</div>
            </th>
            <th v-if="isGem || grantsSkill" class="trade-table-heading">
              <div class="px-1.5 text-right">{{ t(":gem_sockets") }}</div>
            </th>
            <th
              v-if="(filters.quality && !filters.quality.disabled) || isGem"
              class="trade-table-heading"
            >
              <div class="px-1.5 text-right">{{ t(":quality") }}</div>
            </th>
            <th class="trade-table-heading">
              <div class="px-2">{{ t(":status") }}</div>
            </th>
            <th class="trade-table-heading" :class="{ 'w-full': !showSeller }">
              <div class="px-2 text-right">{{ t(":time") }}</div>
            </th>
            <th v-if="showSeller" class="trade-table-heading w-full">
              <div class="px-2">{{ t(":seller") }}</div>
            </th>
          </tr>
        </thead>
        <tbody>
          <template v-for="(result, idx) in groupedResults">
            <tr v-if="!result" :key="idx" class="h-[1.85rem]">
              <td colspan="100" class="text-transparent select-none">***</td>
            </tr>
            <trade-item
              v-else
              :key="result.id"
              :result="result"
              :item="item"
              :show-seller="showSeller"
              :item-level="filters.itemLevel"
              :quality="filters.quality"
            />
          </template>
        </tbody>
      </table>

      <!-- LIKELY PRICE FIXED -->
      <div
        v-if="isLikelyPriceFixed"
        class="p-2 border border-[#594b34] bg-[#1e1a14] rounded m-2"
      >
        <div class="flex items-center text-[#c7c2b8] leading-none text-xs">
          <div>
            {{ t(":likely_price_fixed") }}
          </div>
          <div class="flex-1" />
          <div class="pl-2">
            <button
              class="px-2 py-1 rounded bg-[#2d2922] hover:bg-[#3c362c] border border-[#594b34] text-[#f3dfb0]"
              @click="execFilterExaltDivine"
            >
              {{ t(":filter_exalt_divine") }}
              <i class="fas fa-history text-xs ml-1" />
            </button>
          </div>
        </div>
      </div>

      <!-- Extraction Value -->
      <extraction-value :item="item" :first-result="groupedResults.at(0)" />
    </div>
  </div>
  <ui-error-box v-else>
    <template #name>{{ t(":error") }}</template>
    <p>Error: {{ error }}</p>
    <div v-if="error && errorFix" class="border border-[#474137] p-1 rounded">
      {{ errorFix }}
    </div>
    <template #actions>
      <button class="btn" @click="execSearch">{{ t("Retry") }}</button>
      <button class="btn" @click="openTradeLink">{{ t("Browser") }}</button>
    </template>
  </ui-error-box>
</template>

<script lang="ts">
import { defineComponent, computed, watch, PropType, inject } from "vue";
import { useI18nNs } from "@/web/i18n";
import UiErrorBox from "@/web/ui/UiErrorBox.vue";
import { createTradeRequest } from "./pathofexile-trade";
import { getTradeEndpoint } from "./common";
import { AppConfig } from "@/web/Config";
import { Host } from "@/web/background/IPC";
import { PriceCheckWidget } from "@/web/overlay/interfaces";
import { ItemFilters, StatFilter } from "../filters/interfaces";
import { ItemCategory, ParsedItem } from "@/parser";
import { artificialSlowdown } from "./artificial-slowdown";
import OnlineFilter from "./OnlineFilter.vue";
import PriceEstimateCard from "./PriceEstimateCard.vue";
import TradeItem from "./TradeItem.vue";
import { useTradeApi } from "./trade-api";
import { GEM, GRANTS_REAL_SKILL } from "@/parser/meta";
import ExtractionValue from "./ExtractionValue.vue";

const slowdown = artificialSlowdown(900);

const SHOW_RESULTS = 20;

export default defineComponent({
  components: {
    ExtractionValue,
    OnlineFilter,
    PriceEstimateCard,
    TradeItem,
    UiErrorBox,
  },
  props: {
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
  setup(props) {
    const widget = computed(() => AppConfig<PriceCheckWidget>("price-check")!);
    watch(
      () => props.item,
      (item) => {
        slowdown.reset(item);
      },
      { immediate: true },
    );

    const { error, searchResult, groupedResults, fetchedCount, search } =
      useTradeApi();

    const showBrowser = inject<(url: string) => void>("builtin-browser")!;

    const { t } = useI18nNs("trade_result");

    const tradeHost = computed(() => getTradeEndpoint());
    const builtinBrowser = computed(
      () => Host.isElectron && widget.value.builtinBrowser,
    );

    function makeTradeLink() {
      const league = encodeURIComponent(props.filters.trade.league);
      return searchResult.value
        ? `https://${getTradeEndpoint()}/trade2/search/poe2/${league}/${encodeURIComponent(searchResult.value.id)}`
        : `https://${getTradeEndpoint()}/trade2/search/poe2/${league}?q=${encodeURIComponent(JSON.stringify(createTradeRequest(props.filters, props.stats, props.item)))}`;
    }

    function openTradeLink() {
      showBrowser(makeTradeLink());
    }

    function openExternalTradeLink() {
      window.open(makeTradeLink());
    }

    function openPreferredTradeLink() {
      if (builtinBrowser.value) {
        openTradeLink();
      } else {
        openExternalTradeLink();
      }
    }

    return {
      t,
      list: searchResult,
      tradeHost,
      builtinBrowser,
      rawGroupedResults: groupedResults,
      loadedCount: computed(() =>
        slowdown.isReady.value ? fetchedCount.value : 0,
      ),
      groupedResults: computed(() => {
        if (!slowdown.isReady.value) {
          return Array<undefined>(SHOW_RESULTS);
        } else {
          return [
            ...groupedResults.value,
            ...(groupedResults.value.length < SHOW_RESULTS
              ? Array<undefined>(SHOW_RESULTS - groupedResults.value.length)
              : []),
          ];
        }
      }),
      execSearch: () => {
        search(props.filters, props.stats, props.item);
      },
      execFilterExaltDivine: () => {
        props.filters.trade.currency = "exalted_divine";
      },
      error,
      errorFix: computed(() => {
        if (error.value?.startsWith("Query is too complex.")) {
          return t(":fix_complex_query");
        }
        return undefined;
      }),
      showSeller: computed(() => widget.value.showSeller),
      makeTradeLink,
      openTradeLink,
      openExternalTradeLink,
      openPreferredTradeLink,
      ItemCategory,
      isGem: computed(
        () => props.item.category && GEM.has(props.item.category),
      ),
      grantsSkill: computed(
        () => props.item.category && GRANTS_REAL_SKILL.has(props.item.category),
      ),
      isLikelyPriceFixed: computed(() => {
        if (groupedResults.value.length <= 15) {
          return false;
        }
        const commonCurrencyPrices = groupedResults.value.filter((res) => {
          return (
            /chaos|exalted|divine/i.test(res.priceCurrency) ||
            ((res.priceCurrency === "aug" ||
              res.priceCurrency === "regal" ||
              res.priceCurrency === "transmute") &&
              res.priceAmount < 30)
          );
        });
        return commonCurrencyPrices.length < 5;
      }),
    };
  },
});
</script>

<style lang="postcss">
.overlay-trade-table tbody tr:nth-child(odd) {
  background: #1a1917;
}
.overlay-trade-table tbody tr:nth-child(even) {
  background: #141311;
}

.trade-table-heading {
  @apply sticky top-0;
  background-color: #1c1b18;
  color: #9c968b;
  font-size: 0.75rem;
  font-weight: 500;
  @apply p-0 m-0;
  @apply whitespace-nowrap;
  z-index: 2;

  & > div {
    border-bottom: 1px solid #302c25;
    padding-top: 0.3rem;
    padding-bottom: 0.3rem;
  }
}

.account-status {
  width: 0.375rem;
  height: 0.375rem;
  border-radius: 100%;

  &.instantBuyout {
    background-color: #e86363;
  }

  &.online {
    @apply bg-green-400;
  }

  &.offline {
    @apply bg-red-600;
  }

  &.afk {
    @apply bg-orange-500;
  }

  &.rank-2 {
    @apply bg-blue-600;
  }

  &.rank-3 {
    @apply bg-yellow-600;
  }
}
</style>
