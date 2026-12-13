<template>
  <div
    class="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs"
    :class="
      type === 'success'
        ? 'bg-success/10 border-success/30 text-success'
        : 'bg-danger/10 border-danger/30 text-danger'
    "
  >
    <div class="flex items-center gap-2 min-w-0">
      <CheckCircle2
        v-if="type === 'success'"
        class="w-4 h-4 shrink-0"
      />
      <AlertCircle
        v-else
        class="w-4 h-4 shrink-0"
      />
      <span class="truncate">{{ text }}</span>
    </div>
    <button
      v-if="dismissible"
      type="button"
      class="p-0.5 opacity-70 hover:opacity-100 cursor-pointer"
      aria-label="Schließen"
      @click="emit('dismiss')"
    >
      <X class="w-3.5 h-3.5" />
    </button>
  </div>
</template>

<script setup lang="ts">
import { AlertCircle, CheckCircle2, X } from 'lucide-vue-next'

withDefaults(
  defineProps<{
    type: 'success' | 'error'
    text: string
    dismissible?: boolean
  }>(),
  { dismissible: false }
)

const emit = defineEmits<{ (e: 'dismiss'): void }>()
</script>
