<template>
  <section class="rounded-xl border border-border bg-surface-variant/25 overflow-hidden">
    <div class="px-4 py-3 border-b border-border/70 bg-surface-variant/35 flex items-center justify-between gap-3 flex-wrap">
      <div class="flex items-center gap-2.5 min-w-0">
        <div
          v-if="icon"
          class="w-7 h-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0"
        >
          <component
            :is="icon"
            class="w-3.5 h-3.5"
          />
        </div>
        <div class="min-w-0">
          <div class="flex items-center gap-1.5">
            <h4 class="text-xs font-semibold text-text-main">
              {{ title }}
            </h4>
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
      </div>

      <div
        v-if="$slots.actions"
        class="flex items-center gap-2 shrink-0"
      >
        <slot name="actions" />
      </div>
    </div>

    <div :class="bodyClass">
      <slot />
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, type Component } from 'vue'
import AppInfoHint from '../../../shared/ui/AppInfoHint.vue'

const props = withDefaults(
  defineProps<{
    title: string
    description?: string
    info?: string
    icon?: Component
    noPadding?: boolean
  }>(),
  {
    description: undefined,
    info: undefined,
    icon: undefined,
    noPadding: false,
  }
)

const bodyClass = computed(() => (props.noPadding ? '' : 'p-4'))
</script>
