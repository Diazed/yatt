<template>
  <button
    type="button"
    role="switch"
    :aria-checked="modelValue"
    :aria-label="ariaLabel"
    :disabled="disabled"
    :class="[
      'relative inline-flex shrink-0 items-center rounded-full border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50',
      size === 'sm' ? 'h-4 w-7' : 'h-5 w-9',
      disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer',
      modelValue
        ? 'bg-primary border-primary'
        : 'bg-surface-hover border-border',
    ]"
    @click="toggle"
  >
    <span
      :class="[
        'inline-block rounded-full bg-white shadow-xs transition-transform',
        size === 'sm' ? 'h-3 w-3' : 'h-3.5 w-3.5',
        knobTranslateClass,
      ]"
    />
  </button>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    ariaLabel?: string
    disabled?: boolean
    size?: 'sm' | 'md'
  }>(),
  {
    ariaLabel: undefined,
    disabled: false,
    size: 'md',
  }
)

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
}>()

const knobTranslateClass = computed(() => {
  if (props.size === 'sm') {
    return props.modelValue ? 'translate-x-3' : 'translate-x-0.5'
  }
  return props.modelValue ? 'translate-x-4' : 'translate-x-0.5'
})

const toggle = () => {
  if (props.disabled) return
  emit('update:modelValue', !props.modelValue)
}
</script>
