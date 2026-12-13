<template>
  <div class="flex items-start justify-between gap-4 flex-wrap pb-4 border-b border-border/70">
    <div class="flex items-start gap-3 min-w-0">
      <div
        v-if="icon"
        class="w-9 h-9 rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15 flex items-center justify-center shrink-0 mt-0.5"
      >
        <component
          :is="icon"
          class="w-4.5 h-4.5"
        />
      </div>
      <div class="min-w-0">
        <h3 class="text-base font-semibold text-text-main leading-tight">
          {{ title }}
        </h3>
        <p
          v-if="description"
          class="text-xs text-text-muted mt-1 leading-relaxed"
        >
          {{ description }}
        </p>
      </div>
    </div>

    <div
      v-if="$slots.actions"
      class="flex items-center gap-2 shrink-0"
    >
      <slot name="actions" />
    </div>
  </div>
</template>

<script setup lang="ts">
import type { Component } from 'vue'

defineProps<{
  title: string
  description?: string
  icon?: Component
}>()
</script>
