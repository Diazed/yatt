<template>
  <Transition
    enter-active-class="transition duration-200 ease-out"
    enter-from-class="transform translate-y-3 opacity-0"
    enter-to-class="transform translate-y-0 opacity-100"
    leave-active-class="transition duration-150 ease-in"
    leave-from-class="transform translate-y-0 opacity-100"
    leave-to-class="transform translate-y-3 opacity-0"
  >
    <div
      v-if="currentReminder"
      class="fixed right-4 z-30 w-80 sm:w-96 bg-surface/95 border border-warning/40 rounded-xl shadow-2xl backdrop-blur-md p-4 space-y-3 select-none transition-all duration-200"
      :style="{ bottom: bannerBottom }"
    >
      <div class="flex items-start gap-3">
        <div class="w-8 h-8 rounded-lg bg-warning/15 text-warning border border-warning/25 flex items-center justify-center shrink-0 mt-0.5">
          <Coffee class="w-4 h-4" />
        </div>
        <div class="min-w-0 space-y-1">
          <h4 class="text-xs font-semibold text-text-main leading-snug">
            {{ currentReminder.title }}
          </h4>
          <p class="text-[11px] text-text-muted leading-relaxed">
            {{ currentReminder.message }}
          </p>
        </div>
      </div>

      <div class="flex items-center justify-end gap-1.5 flex-wrap">
        <AppButton
          variant="ghost"
          size="sm"
          @click="dismissForToday(currentReminder.kind)"
        >
          Heute ausblenden
        </AppButton>
        <AppButton
          variant="secondary"
          size="sm"
          @click="snoozeReminder(currentReminder.kind)"
        >
          15 Min später
        </AppButton>
        <AppButton
          variant="primary"
          size="sm"
          @click="startBreak"
        >
          Pause starten
        </AppButton>
      </div>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { Coffee } from 'lucide-vue-next'
import AppButton from '../../../../shared/ui/AppButton.vue'
import { useBreakReminders } from '../composables/useBreakReminders'
import { usePomodoroVisibility } from '../composables/usePomodoroTimer'

withDefaults(defineProps<{ drawerOpen?: boolean }>(), { drawerOpen: true })

const { currentReminder, snoozeReminder, dismissForToday, startBreak } = useBreakReminders()
const { isPomodoroVisible, pomodoroPromptState } = usePomodoroVisibility()

const bannerBottom = computed(() => {
  if (!isPomodoroVisible.value) return '64px'
  return pomodoroPromptState.value !== 'none' ? '192px' : '116px'
})
</script>
