<template>
  <div class="space-y-5">
    <SettingsTabHeader
      title="Arbeitszeiten"
      description="Konfiguriere Wochen- und Tagesziele, Überstundenerfassung, Zeitdarstellung sowie Pomodoro- und Pausen-Hinweise."
      :icon="Clock"
    />

    <SettingsSectionCard
      title="Wochen- & Tagesziele"
      description="Die Wochenarbeitszeit ergibt sich automatisch aus der Summe der Tagesstunden."
      :icon="CalendarDays"
      no-padding
    >
      <template #actions>
        <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-primary/10 text-primary border border-primary/20 tabular-nums">
          {{ formattedWeeklyHours }} Std. / Woche
        </span>
      </template>

      <div class="divide-y divide-border/60">
        <div class="p-4">
          <div class="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2.5">
            <div
              v-for="(day, index) in days"
              :key="day.label"
              :class="[
                'rounded-lg p-2 border transition',
                day.weekend
                  ? 'border-border/50 bg-surface-variant/40'
                  : 'border-border/80 bg-surface',
              ]"
            >
              <AppInput
                v-model="settings[`target_hours_${index + 1}`]"
                :label="day.label"
                type="number"
                size="sm"
                placeholder="8"
              />
            </div>
          </div>
        </div>

        <SettingsToggleRow
          v-model="overtimeTrackingEnabled"
          label="Überstunden-Tracking aktivieren"
          description="Zeigt das aktuelle Überstundensaldo auf dem Dashboard und in der Topbar an."
        />
      </div>
    </SettingsSectionCard>

    <TimePrecisionSettingsSection />

    <PomodoroBreakSettingsSection />
  </div>
</template>

<script setup lang="ts">
import { computed, watch } from 'vue'
import { CalendarDays, Clock } from 'lucide-vue-next'
import { useSettings } from '../../../composables/useSettings'
import SettingsTabHeader from '../../../components/SettingsTabHeader.vue'
import SettingsSectionCard from '../../../components/SettingsSectionCard.vue'
import SettingsToggleRow from '../../../components/SettingsToggleRow.vue'
import AppInput from '../../../../../shared/ui/AppInput.vue'
import TimePrecisionSettingsSection from './TimePrecisionSettingsSection.vue'
import PomodoroBreakSettingsSection from './PomodoroBreakSettingsSection.vue'

const days = [
  { label: 'Mo', weekend: false },
  { label: 'Di', weekend: false },
  { label: 'Mi', weekend: false },
  { label: 'Do', weekend: false },
  { label: 'Fr', weekend: false },
  { label: 'Sa', weekend: true },
  { label: 'So', weekend: true },
]

const { settings } = useSettings()

const overtimeTrackingEnabled = computed({
  get: () => settings.value.enable_overtime_tracking === 'true',
  set: (val: boolean) => {
    settings.value.enable_overtime_tracking = val ? 'true' : 'false'
  },
})

const calculatedWeeklyHours = computed(() => {
  let sum = 0
  for (let i = 1; i <= 7; i += 1) {
    const raw = settings.value[`target_hours_${i}`]
    const parsed = parseFloat(String(raw ?? '0').replace(',', '.'))
    if (Number.isFinite(parsed) && parsed > 0) {
      sum += parsed
    }
  }
  return Math.round(sum * 100) / 100
})

const formattedWeeklyHours = computed(() =>
  String(calculatedWeeklyHours.value).replace('.', ',')
)

watch(
  calculatedWeeklyHours,
  (total) => {
    settings.value.weekly_target_hours = String(total)
  },
  { immediate: true }
)
</script>
