<template>
  <div class="flex gap-px">
    <template v-if="builtin">
      <button
        @click="open(false)"
        class="bg-[#22201d] hover:bg-[#2d2a24] border border-[#3a352c] text-[#c7c2b8] hover:text-[#f3dfb0] text-xs rounded-l px-2 py-1 transition-colors"
      >
        {{ t(text) }}
      </button>
      <button
        @click="open(true)"
        class="bg-[#22201d] hover:bg-[#2d2a24] border border-l-0 border-[#3a352c] text-[#c7c2b8] hover:text-[#f3dfb0] text-xs rounded-r px-2 py-1 transition-colors"
      >
        <i class="fas fa-external-link-alt text-xs" />
      </button>
    </template>
    <button
      v-else
      @click="open(true)"
      class="bg-[#22201d] hover:bg-[#2d2a24] border border-[#3a352c] text-[#c7c2b8] hover:text-[#f3dfb0] text-xs rounded px-2 py-1 transition-colors"
    >
      {{ t(text) }} <i class="fas fa-external-link-alt text-xs ml-0.5" />
    </button>
  </div>
</template>

<script lang="ts">
import { defineComponent, PropType, inject, computed } from "vue";
import { useI18n } from "vue-i18n";
import { Host } from "@/web/background/IPC";
import { AppConfig } from "@/web/Config";
import { PriceCheckWidget } from "@/web/overlay/widgets";

export default defineComponent({
  props: {
    getLink: {
      type: Function as PropType<() => string>,
      required: true,
    },
    text: {
      type: String,
      default: "Trade",
    },
  },
  setup(props) {
    const showBrowser = inject<(url: string) => void>("builtin-browser")!;
    const { t } = useI18n();

    return {
      t,
      builtin: computed(() => {
        if (!Host.isElectron) return false;
        const priceCheck = AppConfig("price-check") as PriceCheckWidget;
        return priceCheck.builtinBrowser;
      }),
      open(isExternal: boolean) {
        const link = props.getLink();
        if (isExternal) {
          window.open(link);
        } else {
          showBrowser(link);
        }
      },
    };
  },
});
</script>
