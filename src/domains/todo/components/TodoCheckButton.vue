<template>
  <AppTooltip :text="title">
    <button
      type="button"
      role="checkbox"
      :aria-checked="checked"
      :disabled="disabled"
      :style="ringStyle"
      :class="[
        'relative overflow-visible group/check border-[1.5px] flex items-center justify-center shrink-0 transition-colors cursor-pointer disabled:cursor-default',
        sizeClass,
        checkedClass,
        justChecked && 'todo-check-pop',
      ]"
      @click.stop="$emit('toggle')"
    >
      <span
        v-if="spark && justChecked"
        class="pointer-events-none absolute inset-0 flex items-center justify-center"
        aria-hidden="true"
      >
        <span
          v-for="angle in SPARK_ANGLES"
          :key="angle"
          class="absolute"
          :style="{ transform: `rotate(${angle}deg)` }"
        >
          <span class="todo-spark-ray" />
        </span>
      </span>
      <svg
        viewBox="0 0 16 16"
        fill="none"
        :class="['transition-opacity', svgSizeClass, iconClass]"
        aria-hidden="true"
      >
        <path
          d="M3.5 8.5 6.5 11.5 12.5 4.5"
          stroke="currentColor"
          stroke-width="2.4"
          stroke-linecap="round"
          stroke-linejoin="round"
          :class="justChecked && 'todo-check-draw'"
        />
      </svg>
    </button>
  </AppTooltip>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import AppTooltip from '../../../shared/ui/AppTooltip.vue';

const SPARK_ANGLES = [0, 60, 120, 180, 240, 300];

const props = withDefaults(
  defineProps<{
    checked: boolean;
    disabled?: boolean;
    title?: string;
    variant?: 'success' | 'primary';
    size?: 'sm' | 'md';
    spark?: boolean;
  }>(),
  {
    disabled: false,
    title: undefined,
    variant: 'success',
    size: 'md',
    spark: false,
  }
);

defineEmits<{
  (e: 'toggle'): void;
}>();

const justChecked = ref(false);
let resetTimer: ReturnType<typeof setTimeout> | null = null;

watch(
  () => props.checked,
  (next, prev) => {
    if (next && !prev) {
      justChecked.value = true;
      if (resetTimer) clearTimeout(resetTimer);
      resetTimer = setTimeout(() => {
        justChecked.value = false;
      }, 600);
    } else if (!next) {
      justChecked.value = false;
    }
  }
);

onBeforeUnmount(() => {
  if (resetTimer) clearTimeout(resetTimer);
});

const sizeClass = computed(() =>
  props.size === 'sm' ? 'w-4 h-4 rounded' : 'w-5 h-5 rounded-md'
);
const svgSizeClass = computed(() => (props.size === 'sm' ? 'w-3 h-3' : 'w-3.5 h-3.5'));

const checkedClass = computed(() => {
  if (!props.checked) {
    return 'border-border hover:border-primary bg-surface';
  }
  return props.variant === 'primary'
    ? 'bg-primary border-primary text-white'
    : 'bg-success border-success text-white';
});

const iconClass = computed(() => {
  if (props.checked) {
    return 'opacity-100';
  }
  return 'opacity-0 group-hover/check:opacity-50 text-primary';
});

const ringStyle = computed(() => ({
  '--check-ring-color':
    props.variant === 'primary' ? 'var(--color-primary)' : 'var(--color-success)',
}));
</script>
