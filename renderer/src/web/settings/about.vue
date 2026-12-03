<template>
  <div class="p-2 flex flex-col h-full items-center">
    <div class="flex flex-col items-center p-2 mb-4">
      <img class="w-12 h-12" src="/images/jeweler.png" />
      <p class="text-base">{{ APP_DISPLAY_NAME }}</p>
      <p class="text-gray-400 text-xs">{{ APP_SUBTITLE }}</p>
      <p class="">{{ t("app.version", [version]) }}</p>
    </div>
    <div
      class="border border-gray-600 rounded p-2 whitespace-normal min-w-min w-72"
    >
      <p>{{ t("updates.disabled_cn") }}</p>
      <p class="text-gray-400">{{ t("updates.disabled_cn_hint") }}</p>
    </div>
    <div class="text-center mt-auto py-8 text-gray-400">
      <p>
        {{ t("app.based_on_upstream") }}
        <a class="border-b" :href="UPSTREAM_REPO_URL" target="_blank"
          >Kvan7/Exiled-Exchange-2</a
        >
        (MIT)
      </p>
      <p class="mt-1 text-xs">{{ t("app.report_cn_issue") }}</p>
    </div>
  </div>
</template>

<script lang="ts">
import { defineComponent } from "vue";
import { useI18n } from "vue-i18n";
import { Host } from "@/web/background/IPC";
import {
  APP_DISPLAY_NAME,
  APP_SUBTITLE,
  UPSTREAM_REPO_URL,
} from "@/web/app-brand";

export default defineComponent({
  name: "settings.about",
  inheritAttrs: false,
  setup() {
    const { t } = useI18n();

    return {
      t,
      APP_DISPLAY_NAME,
      APP_SUBTITLE,
      UPSTREAM_REPO_URL,
      version: Host.version,
    };
  },
});
</script>
