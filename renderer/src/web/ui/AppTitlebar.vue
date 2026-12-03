<template>
  <div :class="$style.titlebar">
    <div class="flex items-center min-w-0">
      <slot />
    </div>
    <button
      type="button"
      @click="emit('click')"
      class="truncate flex-1 text-center text-xs text-[#d6d1c6] hover:text-[#f3dfb0] transition-colors"
    >
      <slot name="title">{{ title }}</slot>
    </button>
    <div class="flex items-center shrink-0">
      <slot name="right" />
      <button
        type="button"
        @click.stop="emit('close')"
        tabindex="-1"
        :class="[$style.button, $style.close]"
        title="Close"
      >
        <i class="fas fa-times"></i>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  title?: string;
}>();

const emit = defineEmits<{
  (e: "click" | "close"): void;
}>();
</script>

<style lang="postcss" module>
.titlebar {
  background-color: #191816;
  color: #a39e93;
  border-bottom: 1px solid #2e2a23;
  display: flex;
  justify-content: space-between;
  align-items: center;
  height: 1.75rem;
  line-height: 1.75rem;

  button {
    @apply px-2;
    height: 1.75rem;

    &:hover {
      color: #f3dfb0;
      background-color: rgba(255, 255, 255, 0.06);
    }

    &.close:hover {
      @apply text-red-200;
      background-color: #b91c1c;
    }
  }
}
</style>
