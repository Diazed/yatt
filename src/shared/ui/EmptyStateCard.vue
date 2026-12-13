<template>
  <div class="py-8 px-4 rounded-xl border border-dashed border-border bg-surface-variant/15 text-center space-y-3">
    <div
      class="w-10 h-10 mx-auto rounded-xl flex items-center justify-center"
      :class="iconBgClass"
    >
      <slot name="icon" />
    </div>
    <div class="space-y-1">
      <p class="text-sm font-medium text-text-main">
        {{ title }}
      </p>
      <p class="text-xs text-text-muted max-w-sm mx-auto">
        {{ description }}
      </p>
    </div>
    <slot name="action" />
  </div>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    title: string
    description: string
    iconBgClass?: string
  }>(),
  { iconBgClass: 'bg-primary/10 text-primary' }
)
</script>
