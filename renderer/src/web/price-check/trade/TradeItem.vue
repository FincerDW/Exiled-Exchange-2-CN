<template>
  <tr
    ref="target"
    class="trade-row transition-colors"
    :class="{ 'trade-row-pinned': isPinned }"
    @mouseenter="onRowEnter"
    @mouseleave="onRowLeave"
  >
    <!-- 左侧小眼睛：直接悬停预览装备卡片，单击固定/取消固定 -->
    <td class="pl-2 pr-1 text-center align-middle w-7">
      <button
        v-if="result.displayItem"
        ref="eyeTarget"
        type="button"
        class="eye-btn"
        :class="{ 'eye-btn-active': isPinned }"
        :title="isPinned ? t(':eye_pinned_tip') : t(':eye_hover_tip')"
        @mouseenter="onEyeEnter"
        @mouseleave="onEyeLeave"
        @click.stop="togglePin"
      >
        <i class="fas fa-eye" />
      </button>
      <div v-if="result.displayItem" class="hidden">
        <div ref="content">
          <tooltip-item v-if="shouldRenderTooltip" :result="result" />
        </div>
      </div>
    </td>

    <!-- 价格（数量 × 通货图标 + 本地化通货名） -->
    <td class="px-2 whitespace-nowrap align-middle">
      <span class="inline-flex items-center gap-1">
        <span class="font-medium text-[#f0ece3] tabular-nums">{{
          result.priceAmount
        }}</span>
        <span class="text-[#78736a] text-xs">×</span>
        <img
          v-if="currencyInfo.icon"
          :src="currencyInfo.icon"
          :alt="currencyInfo.label"
          :title="currencyInfo.label"
          class="w-4 h-4 object-contain inline-block shrink-0"
        />
        <span
          class="text-xs text-[#c7c2b8] truncate max-w-[4.5rem]"
          :title="currencyInfo.label"
          >{{ currencyInfo.label }}</span
        >
        <span
          v-if="
            result.normalizedPriceCurrency &&
            result.priceCurrency !== result.normalizedPriceCurrency.id &&
            result.priceCurrency !== 'divine' &&
            result.normalizedPrice
          "
          class="text-xs text-[#807b72]"
        >
          ({{ result.normalizedPrice
          }}{{ result.normalizedPriceCurrency.abbrev }})
        </span>
      </span>
      <span
        v-if="result.listedTimes > 2"
        class="rounded px-1 text-xs text-[#141414] bg-[#a8a298] ml-1"
        ><span class="font-sans">×</span>{{ result.listedTimes }}</span
      ><i
        v-else-if="!result.hasNote && !result.isInstantBuyout"
        class="fas fa-question text-xs text-[#78736a] ml-1"
      />
    </td>

    <td
      v-if="item.stackSize"
      class="px-1.5 text-right text-[#c7c2b8] tabular-nums"
    >
      {{ result.stackSize }}
    </td>

    <td
      v-if="itemLevel"
      class="px-1.5 whitespace-nowrap text-right text-[#c7c2b8] tabular-nums"
    >
      {{ result.itemLevel }}
    </td>
    <td
      v-if="isGem || item.category === ItemCategory.UncutGem"
      class="px-1.5 whitespace-nowrap text-right text-[#c7c2b8] tabular-nums"
    >
      {{ result.level }}
    </td>
    <td
      v-if="isGem || grantsSkill"
      class="px-1.5 whitespace-nowrap text-right text-[#c7c2b8] tabular-nums"
    >
      {{ result.gemSockets }}
    </td>
    <td
      v-if="(quality && !quality.disabled) || isGem"
      class="px-1.5 whitespace-nowrap text-blue-300 text-right tabular-nums"
    >
      {{ result.quality }}
    </td>

    <!-- 状态 / 即刻购买 / 私聊 -->
    <td class="px-2 whitespace-nowrap align-middle">
      <span
        v-if="result.gone"
        class="inline-block rounded border px-1.5 py-px text-xs border-red-500 text-red-400"
        >{{ t("Gone") }}</span
      >
      <span
        v-else-if="result.isMine"
        class="inline-block rounded px-1.5 py-px text-xs text-[#141414] bg-[#a8a298]"
        >{{ t("You") }}</span
      >
      <button
        v-else-if="result.hideoutToken"
        type="button"
        class="buyout-btn"
        :class="{
          'buyout-btn-sent': actionState === 'sent',
          'buyout-btn-error': actionState === 'error',
        }"
        :disabled="actionState === 'sending'"
        :title="actionTooltip"
        @click.stop="triggerBuyout"
      >
        <template v-if="actionState === 'sending'">{{
          t(":buyout_sending")
        }}</template>
        <template v-else-if="actionState === 'sent'">{{
          t(":buyout_sent")
        }}</template>
        <template v-else-if="actionState === 'error'">{{
          actionError || t(":buyout_failed")
        }}</template>
        <template v-else>{{ t(":instant_buyout") }}</template>
      </button>
      <button
        v-else-if="result.whisperToken || result.whisper"
        type="button"
        class="whisper-btn"
        :class="{
          'buyout-btn-sent': actionState === 'sent',
          'buyout-btn-error': actionState === 'error',
        }"
        :disabled="actionState === 'sending'"
        :title="actionTooltip"
        @click.stop="triggerWhisper"
      >
        <template v-if="actionState === 'sending'">…</template>
        <template v-else-if="actionState === 'sent'">{{
          result.whisperToken ? t(":whisper_sent") : t(":whisper_copied")
        }}</template>
        <template v-else-if="actionState === 'error'">{{
          actionError || t(":buyout_failed")
        }}</template>
        <template v-else>{{ t(":whisper_btn") }}</template>
      </button>
      <span
        v-else
        class="inline-flex items-center gap-1.5 text-xs text-[#9c968b]"
      >
        <span
          class="account-status"
          :class="
            result.isInstantBuyout ? 'instantBuyout' : result.accountStatus
          "
        />
        <span v-if="result.isInstantBuyout" class="text-[#e86363]">{{
          t(":instant_buyout")
        }}</span>
        <span v-else>{{ statusLabel }}</span>
      </span>
      <span
        v-if="result.inDemand"
        class="rounded px-1 bg-yellow-500 text-black text-xs ml-1"
        >{{ t("in demand") }}</span
      >
    </td>

    <!-- 上架时间 -->
    <td
      class="px-2 whitespace-nowrap text-right text-xs text-[#9c968b] align-middle tabular-nums"
    >
      {{ result.relativeDate }}
    </td>

    <!-- 卖家（仅在开启显示卖家时呈现） -->
    <td v-if="showSeller" class="px-2 whitespace-nowrap align-middle">
      <span
        class="font-sans text-xs text-[#9c968b] truncate inline-block max-w-[6.5rem]"
        :title="showSeller === 'ign' ? result.ign : result.accountName"
        >{{ showSeller === "ign" ? result.ign : result.accountName }}</span
      >
    </td>
  </tr>
</template>

<script lang="ts">
import {
  computed,
  defineComponent,
  nextTick,
  onBeforeUnmount,
  onMounted,
  PropType,
  ref,
} from "vue";
import { PricingResult, requestTradeWhisper } from "./pathofexile-trade";
import { resolveCurrencyDisplay } from "./currency-display";
import { ParsedItem } from "@/parser/ParsedItem";
import { FilterNumeric } from "../filters/interfaces";
import { useI18nNs } from "@/web/i18n";
import { PriceCheckWidget } from "@/web/overlay/widgets";
import tippy, { Instance } from "tippy.js";
import "tippy.js/dist/tippy.css";
import { AppConfig } from "@/web/Config";
import { ItemCategory } from "@/parser";
import TooltipItem from "./TooltipItem.vue";
import { GEM, GRANTS_REAL_SKILL } from "@/parser/meta";

export default defineComponent({
  name: "TradeItem",
  components: { TooltipItem },
  props: {
    result: {
      type: Object as PropType<
        PricingResult & {
          listedTimes: number;
        }
      >,
      required: true,
    },
    item: {
      type: Object as PropType<ParsedItem>,
      required: true,
    },
    showSeller: {
      type: [Boolean, String] as PropType<PriceCheckWidget["showSeller"]>,
      default: undefined,
    },
    itemLevel: {
      type: Object as PropType<FilterNumeric>,
      default: undefined,
    },
    quality: {
      type: Object as PropType<FilterNumeric>,
      default: undefined,
    },
  },

  setup(props) {
    const tooltipOption = computed(
      () => AppConfig<PriceCheckWidget>("price-check")!.itemHoverTooltip,
    );
    const target = ref<HTMLElement>(null!);
    const eyeTarget = ref<HTMLElement | null>(null);
    const content = ref<HTMLElement | null>(null);
    const { t } = useI18nNs("trade_result");
    let itemTippy: Instance | undefined;
    let hideTimer: ReturnType<typeof setTimeout> | undefined;

    const isShiftPressed = ref(false);
    const isRowHovered = ref(false);
    const isEyeHovered = ref(false);
    const isPopperHovered = ref(false);
    const isPinned = ref(false);
    const shouldRenderTooltip = computed(
      () =>
        isRowHovered.value ||
        isEyeHovered.value ||
        isPopperHovered.value ||
        isPinned.value,
    );

    const actionState = ref<"idle" | "sending" | "sent" | "error">("idle");
    const actionError = ref("");

    const currencyInfo = computed(() =>
      resolveCurrencyDisplay(props.result.priceCurrency, AppConfig().language),
    );

    const statusLabel = computed(() => {
      switch (props.result.accountStatus) {
        case "online":
          return t("Online");
        case "afk":
          return "AFK";
        default:
          return t("Offline");
      }
    });

    const actionTooltip = computed(() => {
      if (actionError.value) return actionError.value;
      if (props.result.hideoutToken) {
        return props.result.fee != null
          ? t(":buyout_tip_fee", [props.result.fee])
          : t(":buyout_tip");
      }
      if (props.result.whisperToken) {
        return t(":whisper_tip", [
          props.result.ign || props.result.accountName,
        ]);
      }
      return t(":whisper_copy_tip");
    });

    function cancelHide() {
      if (hideTimer != null) {
        clearTimeout(hideTimer);
        hideTimer = undefined;
      }
    }

    function showTooltipNow() {
      cancelHide();
      if (!itemTippy) return;
      nextTick(() => {
        itemTippy?.show();
      });
    }

    function scheduleHide() {
      cancelHide();
      hideTimer = setTimeout(() => {
        const keepForRow =
          isRowHovered.value &&
          (tooltipOption.value === "always" ||
            (tooltipOption.value === "keybind" && isShiftPressed.value));
        if (
          !isPinned.value &&
          !isEyeHovered.value &&
          !isPopperHovered.value &&
          !keepForRow
        ) {
          itemTippy?.hide();
        }
      }, 70);
    }

    function onEyeEnter() {
      isEyeHovered.value = true;
      showTooltipNow();
    }

    function onEyeLeave() {
      isEyeHovered.value = false;
      scheduleHide();
    }

    function onRowEnter() {
      isRowHovered.value = true;
      if (
        tooltipOption.value === "always" ||
        (tooltipOption.value === "keybind" && isShiftPressed.value)
      ) {
        showTooltipNow();
      }
    }

    function onRowLeave() {
      isRowHovered.value = false;
      scheduleHide();
    }

    function togglePin() {
      if (!itemTippy) return;
      cancelHide();
      isPinned.value = !isPinned.value;
      if (isPinned.value) {
        showTooltipNow();
      } else {
        itemTippy.hide();
      }
    }

    async function triggerBuyout() {
      const token = props.result.hideoutToken;
      if (!token || actionState.value === "sending") return;
      actionState.value = "sending";
      actionError.value = "";
      try {
        await requestTradeWhisper(token);
        actionState.value = "sent";
      } catch (err) {
        actionState.value = "error";
        actionError.value =
          err instanceof Error ? err.message : t(":buyout_failed");
      }
    }

    async function triggerWhisper() {
      if (actionState.value === "sending") return;
      actionError.value = "";
      if (props.result.whisperToken) {
        actionState.value = "sending";
        try {
          await requestTradeWhisper(props.result.whisperToken);
          actionState.value = "sent";
        } catch (err) {
          actionState.value = "error";
          actionError.value =
            err instanceof Error ? err.message : t(":buyout_failed");
        }
      } else if (props.result.whisper) {
        try {
          await navigator.clipboard.writeText(props.result.whisper);
          actionState.value = "sent";
        } catch {
          actionState.value = "error";
          actionError.value = t(":buyout_failed");
        }
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Shift") {
        isShiftPressed.value = true;
        if (tooltipOption.value === "keybind" && isRowHovered.value) {
          showTooltipNow();
        }
      }
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      if (event.key === "Shift") {
        isShiftPressed.value = false;
        if (tooltipOption.value === "keybind") {
          scheduleHide();
        }
      }
    };

    let popperEl: HTMLElement | null = null;
    const onPopperEnter = () => {
      isPopperHovered.value = true;
      cancelHide();
    };
    const onPopperLeave = () => {
      isPopperHovered.value = false;
      scheduleHide();
    };

    onMounted(() => {
      if (eyeTarget.value && content.value && props.result.displayItem) {
        itemTippy = tippy(eyeTarget.value, {
          content: content.value,
          interactive: true,
          theme: "item-tooltip",
          trigger: "manual",
          placement: "left",
          arrow: true,
          delay: [0, 0],
          animation: false,
          maxWidth: "none",
          appendTo: () => document.body,
          onClickOutside() {
            if (isPinned.value) {
              isPinned.value = false;
              itemTippy?.hide();
            }
          },
          onHidden() {
            isPinned.value = false;
            isPopperHovered.value = false;
          },
        });
        popperEl = itemTippy.popper;
        popperEl.addEventListener("mouseenter", onPopperEnter);
        popperEl.addEventListener("mouseleave", onPopperLeave);
      }

      if (tooltipOption.value === "keybind") {
        window.addEventListener("keydown", handleKeyDown);
        window.addEventListener("keyup", handleKeyUp);
      }
    });

    onBeforeUnmount(() => {
      cancelHide();
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      if (popperEl) {
        popperEl.removeEventListener("mouseenter", onPopperEnter);
        popperEl.removeEventListener("mouseleave", onPopperLeave);
      }
      itemTippy?.destroy();
    });

    return {
      t,
      target,
      eyeTarget,
      content,
      isPinned,
      shouldRenderTooltip,
      ItemCategory,
      currencyInfo,
      statusLabel,
      actionState,
      actionError,
      actionTooltip,
      triggerBuyout,
      triggerWhisper,
      onEyeEnter,
      onEyeLeave,
      onRowEnter,
      onRowLeave,
      togglePin,
      isGem: computed(
        () => props.item.category && GEM.has(props.item.category),
      ),
      grantsSkill: computed(
        () => props.item.category && GRANTS_REAL_SKILL.has(props.item.category),
      ),
    };
  },
});
</script>

<style lang="postcss">
.trade-row {
  border-bottom: 1px solid rgba(255, 255, 255, 0.04);
  height: 1.85rem;

  &:hover {
    background-color: rgba(255, 255, 255, 0.06) !important;
  }

  &.trade-row-pinned {
    background-color: rgba(212, 175, 105, 0.14) !important;
  }
}

.eye-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.45rem;
  height: 1.35rem;
  border-radius: 0.25rem;
  color: #b5b2aa;
  transition:
    color 0.12s ease,
    background-color 0.12s ease;

  &:hover,
  &.eye-btn-active {
    color: #f3dfb0;
    background-color: rgba(212, 175, 105, 0.2);
  }
}

.buyout-btn {
  color: #e86363;
  font-size: 0.78rem;
  font-weight: 500;
  padding: 0.12rem 0.42rem;
  border-radius: 0.25rem;
  transition:
    background-color 0.12s ease,
    color 0.12s ease;

  &:hover:not(:disabled) {
    color: #ff8585;
    background-color: rgba(232, 99, 99, 0.18);
  }

  &:disabled {
    opacity: 0.65;
  }
}

.whisper-btn {
  color: #7eb6ff;
  font-size: 0.78rem;
  padding: 0.12rem 0.42rem;
  border-radius: 0.25rem;
  transition:
    background-color 0.12s ease,
    color 0.12s ease;

  &:hover:not(:disabled) {
    color: #a8cfff;
    background-color: rgba(126, 182, 255, 0.18);
  }
}

.buyout-btn-sent {
  color: #68d391 !important;
}

.buyout-btn-error {
  color: #f6e05e !important;
  max-width: 5.5rem;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tippy-box[data-theme~="item-tooltip"] {
  @apply w-fit h-fit;
  @apply shadow-none bg-transparent;
}

div[data-tippy-root] .tippy-box[data-theme~="item-tooltip"] {
  @apply bg-transparent;
}

.tippy-box[data-theme~="item-tooltip"] .tippy-content {
  @apply p-0 w-fit h-fit;
}

.tippy-box[data-theme~="item-tooltip"] > .tippy-arrow::before {
  @apply text-white;
}
</style>
