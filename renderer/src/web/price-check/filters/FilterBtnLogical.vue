<template>
  <button
    type="button"
    :class="[
      $style.btn,
      { [$style.active]: active != null ? active : !filter.disabled },
    ]"
    @click="toggle"
  >
    <img v-if="img" :src="img" class="w-4 h-4 mr-1" />
    <span>{{ t(text) }}</span>
    <i
      v-if="collapse"
      class="pl-1.5 text-[10px] text-[#9c968b]"
      :class="filter.disabled ? 'fas fa-chevron-down' : 'fas fa-chevron-up'"
    />
  </button>
</template>

<script setup lang="ts">
import { type PropType } from "vue";
import { useI18n } from "vue-i18n";

const props = defineProps({
  filter: {
    type: Object as PropType<{ disabled: boolean }>, // will be mutated directly, instead of emit
    required: true,
  },
  text: { type: String, required: true },
  img: { type: String, default: undefined },
  readonly: { type: Boolean, default: undefined },
  active: { type: Boolean, default: undefined },
  collapse: { type: Boolean, default: undefined },
});

const { t } = useI18n();

function toggle() {
  const { filter, readonly } = props;
  if (!readonly) {
    filter.disabled = !filter.disabled;
  }
}
</script>

<style lang="postcss" module>
.btn {
  display: inline-flex;
  align-items: center;
  background-color: transparent;
  color: #a8a39a;
  border: 1px solid transparent;
  border-radius: 0.25rem;
  padding: 0.05rem 0.5rem;
  font-size: 0.78rem;
  line-height: 1.3rem;
  transition:
    background-color 0.12s ease,
    border-color 0.12s ease,
    color 0.12s ease;

  &:hover {
    background-color: rgba(255, 255, 255, 0.06);
    color: #e6e2d8;
  }

  &.active {
    background-color: #3a3834;
    border-color: #70685b;
    color: #f5f2ea;
  }
}
</style>
