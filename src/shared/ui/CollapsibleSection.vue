<template>
  <CollapsibleRoot
    v-model:open="open"
    class="space-y-2"
  >
    <CollapsibleTrigger
      type="button"
      class="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-text-muted hover:text-text-main transition cursor-pointer"
    >
      <ChevronRight
        class="w-3.5 h-3.5 transition-transform"
        :class="{ 'rotate-90': open }"
      />
      <span>{{ title }}</span>
      <span
        v-if="badge"
        class="px-1.5 py-0.2 rounded-full text-[10px] font-semibold bg-surface-variant border border-border text-text-muted"
      >
        {{ badge }}
      </span>
    </CollapsibleTrigger>
    <CollapsibleContent>
      <slot />
    </CollapsibleContent>
  </CollapsibleRoot>
</template>

<script setup lang="ts">
import { CollapsibleContent, CollapsibleRoot, CollapsibleTrigger } from 'reka-ui'
import { ChevronRight } from 'lucide-vue-next'

const open = defineModel<boolean>({ default: true })

defineProps<{
  title: string
  badge?: string
}>()
</script>
