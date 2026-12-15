<template>
  <DialogRoot
    :open="open"
    @update:open="emit('update:open', $event)"
  >
    <DialogPortal>
      <DialogOverlay class="fixed inset-0 z-[70] bg-black/80 backdrop-blur-xs" />
      <DialogContent
        class="fixed inset-0 z-[70] flex items-center justify-center p-4 focus:outline-none pointer-events-none"
        @interact-outside="emit('update:open', false)"
      >
        <div
          class="relative flex flex-col items-center gap-2 max-w-[90vw] max-h-[90vh] pointer-events-auto"
          @click.stop
        >
          <DialogTitle class="sr-only">
            {{ alt || 'Bildvorschau' }}
          </DialogTitle>
          <button
            type="button"
            aria-label="Vorschau schließen"
            class="absolute -top-3 -right-3 p-1.5 rounded-full bg-surface border border-border text-text-main shadow-lg hover:bg-surface-hover transition cursor-pointer"
            @click="emit('update:open', false)"
          >
            <X class="w-4 h-4" />
          </button>
          <img
            v-if="src"
            :src="src"
            :alt="alt || ''"
            class="max-h-[85vh] max-w-[90vw] object-contain rounded-xl shadow-2xl bg-surface/10"
          >
          <p
            v-if="alt"
            class="text-xs text-white/85 text-center max-w-lg truncate px-2"
          >
            {{ alt }}
          </p>
        </div>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>

<script setup lang="ts">
import { DialogContent, DialogOverlay, DialogPortal, DialogRoot, DialogTitle } from 'reka-ui'
import { X } from 'lucide-vue-next'

defineProps<{
  open: boolean
  src: string | null
  alt?: string
}>()

const emit = defineEmits<{
  (e: 'update:open', value: boolean): void
}>()
</script>
