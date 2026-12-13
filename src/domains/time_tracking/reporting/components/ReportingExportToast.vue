<template>
  <Transition
    enter-active-class="transition duration-200 ease-out"
    enter-from-class="opacity-0 translate-y-2"
    enter-to-class="opacity-100 translate-y-0"
    leave-active-class="transition duration-150 ease-in"
    leave-from-class="opacity-100 translate-y-0"
    leave-to-class="opacity-0 translate-y-2"
  >
    <div
      v-if="message"
      role="status"
      aria-live="polite"
      class="fixed bottom-6 right-6 z-50 inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-primary/30 bg-surface shadow-xl text-xs font-medium text-text-main pointer-events-none"
    >
      <CheckCircle2 class="w-4 h-4 text-success shrink-0" />
      <span>{{ message }}</span>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { CheckCircle2 } from 'lucide-vue-next';

defineProps<{
  message: string | null;
}>();
</script>
