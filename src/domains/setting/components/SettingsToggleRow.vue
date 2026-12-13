<template>
  <div
    :class="[
      'flex items-center justify-between gap-4',
      compact ? 'py-2.5 px-3.5' : 'py-3 px-4',
      disabled && 'opacity-60',
    ]"
  >
    <div class="min-w-0 flex-1">
      <div class="flex items-center gap-1.5">
        <button
          type="button"
          :disabled="disabled"
          class="text-xs font-medium text-text-main text-left cursor-pointer disabled:cursor-not-allowed"
          @click="toggle"
        >
          {{ label }}
        </button>
        <AppInfoHint
          v-if="info"
          :text="info"
        />
      </div>
      <p
        v-if="description"
        class="text-[11px] text-text-muted leading-snug mt-0.5"
      >
        {{ description }}
      </p>
    </div>

    <div class="flex items-center gap-2.5 shrink-0">
      <slot name="extra" />
      <AppSwitch
        :model-value="modelValue"
        :aria-label="label"
        :disabled="disabled"
        :size="compact ? 'sm' : 'md'"
        @update:model-value="emit('update:modelValue', $event)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import AppInfoHint from '../../../shared/ui/AppInfoHint.vue'
import AppSwitch from '../../../shared/ui/AppSwitch.vue'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    label: string
    description?: string
    info?: string
    disabled?: boolean
    compact?: boolean
  }>(),
  {
    description: undefined,
    info: undefined,
    disabled: false,
    compact: false,
  }
)

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
}>()

const toggle = () => {
  if (props.disabled) return
  emit('update:modelValue', !props.modelValue)
}
</script>
