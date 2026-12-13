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
      v-if="isVisible"
      :class="[
        'fixed bottom-16 right-0 z-30 px-4 pointer-events-none flex justify-end transition-all duration-200',
        drawerOpen ? 'left-64' : 'left-16',
      ]"
    >
      <!-- Focus/Break Completion Prompt Card -->
      <div
        v-if="promptState !== 'none'"
        class="pointer-events-auto w-80 sm:w-96 bg-surface/95 border border-border rounded-xl shadow-2xl backdrop-blur-md p-3.5 space-y-2.5 select-none"
      >
        <div class="flex items-start justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <div class="w-7 h-7 rounded-lg bg-primary/15 text-primary flex items-center justify-center shrink-0">
              <component
                :is="promptState === 'focus_done' ? Coffee : Timer"
                class="w-4 h-4"
              />
            </div>
            <p class="text-xs font-semibold text-text-main leading-snug">
              {{ promptTitle }}
            </p>
          </div>

          <div class="flex items-center gap-1.5 shrink-0">
            <AppTooltip
              v-if="promptState === 'focus_done'"
              :text="breakBadgeTooltip"
            >
              <span :class="['inline-flex items-center justify-center w-6 h-6 rounded-full border', breakToneClass]">
                <component
                  :is="paidBreaks ? Coffee : Pause"
                  class="w-3 h-3"
                />
              </span>
            </AppTooltip>
            <AppTooltip text="Pomodoro beenden · Zeiterfassung läuft weiter">
              <button
                type="button"
                class="p-1 rounded-full text-text-muted hover:text-text-main hover:bg-surface-hover transition cursor-pointer"
                aria-label="Pomodoro beenden"
                @click="stopPomodoroSession"
              >
                <X class="w-3.5 h-3.5" />
              </button>
            </AppTooltip>
          </div>
        </div>

        <div class="flex items-center justify-end gap-2">
          <template v-if="promptState === 'focus_done'">
            <AppButton
              variant="ghost"
              size="sm"
              @click="skipBreak"
            >
              Überspringen
            </AppButton>
            <AppButton
              variant="primary"
              size="sm"
              @click="startBreak"
            >
              Pause starten
            </AppButton>
          </template>
          <template v-else>
            <AppButton
              variant="secondary"
              size="sm"
              @click="extendBreak(5)"
            >
              +5 Min
            </AppButton>
            <AppButton
              variant="primary"
              size="sm"
              @click="continueWork"
            >
              Weiterarbeiten
            </AppButton>
          </template>
        </div>
      </div>

      <!-- Compact Running Pomodoro Pill -->
      <div
        v-else
        class="pointer-events-auto bg-surface/95 border border-border rounded-full shadow-lg backdrop-blur-md px-3.5 py-1.5 flex items-center gap-2.5 text-xs select-none"
      >
        <span
          v-if="phase === 'focus'"
          class="inline-flex items-center justify-center w-5 h-5 rounded-full shrink-0 bg-primary/15 text-primary"
        >
          <Timer class="w-3.5 h-3.5" />
        </span>
        <AppTooltip
          v-else
          :text="breakToggleTooltip"
        >
          <button
            type="button"
            :class="['inline-flex items-center justify-center w-5 h-5 rounded-full shrink-0 border transition hover:scale-105 cursor-pointer', breakToneClass]"
            :aria-label="breakToggleTooltip"
            @click="toggleBreakPaid"
          >
            <component
              :is="paidBreaks ? Coffee : Pause"
              class="w-3 h-3"
            />
          </button>
        </AppTooltip>

        <div class="flex items-center gap-1.5">
          <span class="font-medium text-text-main">{{ phaseLabel }}</span>
          <span
            v-if="phase === 'focus' && isPaused"
            class="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-warning/15 text-warning border border-warning/25"
          >Pausiert</span>
        </div>

        <span class="font-mono font-semibold tabular-nums text-text-main pl-1 border-l border-border">
          {{ formattedRemaining }}
        </span>

        <div class="flex items-center gap-0.5 pl-1 border-l border-border">
          <AppTooltip :text="phase === 'focus' ? 'Pause starten' : 'Pause beenden'">
            <button
              type="button"
              class="p-1 rounded-full text-text-muted hover:text-primary hover:bg-surface-hover transition cursor-pointer"
              @click="phase === 'focus' ? startBreak() : continueWork()"
            >
              <component
                :is="phase === 'focus' ? Coffee : Play"
                class="w-3.5 h-3.5"
              />
            </button>
          </AppTooltip>

          <AppTooltip text="Zyklus zurücksetzen">
            <button
              type="button"
              aria-label="Zyklus zurücksetzen"
              class="p-1 rounded-full text-text-muted hover:text-text-main hover:bg-surface-hover transition cursor-pointer"
              @click="resetCycle"
            >
              <RotateCcw class="w-3.5 h-3.5" />
            </button>
          </AppTooltip>

          <AppTooltip text="Pomodoro beenden · Zeiterfassung läuft weiter">
            <button
              type="button"
              class="p-1 rounded-full text-text-muted hover:text-text-main hover:bg-surface-hover transition cursor-pointer"
              aria-label="Pomodoro beenden"
              @click="stopPomodoroSession"
            >
              <X class="w-3.5 h-3.5" />
            </button>
          </AppTooltip>
        </div>
      </div>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { Coffee, Pause, Play, RotateCcw, Timer, X } from 'lucide-vue-next'
import AppButton from '../../../../shared/ui/AppButton.vue'
import AppTooltip from '../../../../shared/ui/AppTooltip.vue'
import { usePomodoroTimer } from '../composables/usePomodoroTimer'

withDefaults(defineProps<{ drawerOpen?: boolean }>(), { drawerOpen: true })

const {
  isVisible, phase, cycleCount, cyclesBeforeLongBreak, remainingSeconds,
  promptState, paidBreaks, isPaused,
  startBreak, toggleBreakPaid, skipBreak, continueWork, extendBreak, resetCycle, stopPomodoroSession,
} = usePomodoroTimer()

const promptTitle = computed(() =>
  promptState.value === 'focus_done' ? `Fokusblock ${cycleCount.value}/${cyclesBeforeLongBreak.value} geschafft — Pause starten?` : 'Pause beendet — bereit zum Weiterarbeiten?'
)
const breakBadgeTooltip = computed(() =>
  paidBreaks.value ? 'Zählt als Arbeitszeit und wird nicht abgezogen' : 'Wird von der Netto-Arbeitszeit abgezogen'
)
const breakToggleTooltip = computed(() =>
  paidBreaks.value ? 'Zählt als Arbeitszeit · Klicken, um Pause abzuziehen' : 'Wird abgezogen · Klicken, um als Arbeitszeit zu werten'
)
const breakToneClass = computed(() =>
  paidBreaks.value ? 'bg-success/15 text-success border-success/25' : 'bg-warning/15 text-warning border-warning/25'
)
const phaseLabel = computed(() => {
  if (phase.value === 'focus') return `Fokus ${cycleCount.value}/${cyclesBeforeLongBreak.value}`
  return phase.value === 'long_break' ? 'Lange Pause' : 'Kurze Pause'
})
const formattedRemaining = computed(() => {
  const safe = Math.max(0, Math.floor(remainingSeconds.value))
  return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`
})
</script>
