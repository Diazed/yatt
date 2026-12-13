<template>
  <SettingsSectionCard
    title="Pomodoro & Pausen"
    description="Steuere Fokus-Zyklen im Pomodoro-Modus sowie Hinweise für regelmäßige Ruhephasen."
    :icon="Coffee"
    no-padding
  >
    <div class="divide-y divide-border/60">
      <div>
        <SettingsToggleRow
          v-model="pomodoroEnabled"
          label="Pomodoro-Modus aktivieren"
          description="Blendet den Pomodoro-Button bei laufendem Timer ein. Sitzungen starten nur auf deinen Klick."
        />

        <div
          v-if="pomodoroEnabled"
          class="px-4 pb-4 space-y-3"
        >
          <div class="pl-3 border-l-2 border-primary/25 space-y-3">
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <AppInput
                v-model="settings.pomodoro_focus_minutes"
                label="Fokus"
                suffix="Min."
                type="number"
                size="sm"
                placeholder="25"
              />
              <AppInput
                v-model="settings.pomodoro_short_break_minutes"
                label="Kurze Pause"
                suffix="Min."
                type="number"
                size="sm"
                placeholder="5"
              />
              <AppInput
                v-model="settings.pomodoro_long_break_minutes"
                label="Lange Pause"
                suffix="Min."
                type="number"
                size="sm"
                placeholder="15"
              />
              <AppInput
                v-model="settings.pomodoro_cycles_before_long_break"
                label="Zyklen bis lange Pause"
                type="number"
                size="sm"
                placeholder="4"
              />
            </div>

            <div class="rounded-lg border border-border/70 bg-surface">
              <SettingsToggleRow
                v-model="pomodoroPaidBreaks"
                label="Pomodoro-Pausen als Arbeitszeit werten"
                description="Wird grün mit Kaffee-Icon markiert und nicht abgezogen. Jederzeit live oder im Editor umstellbar."
                info="Mitgezählte Pausen werden grün mit Kaffee-Icon dargestellt, abgezogene Pausen gelb mit Pause-Icon."
                compact
              />
            </div>
          </div>
        </div>
      </div>

      <div>
        <SettingsToggleRow
          v-model="breakRemindersEnabled"
          label="Erinnerung gegen Durcharbeiten"
          description="Weist dich nach längerer Arbeit am Stück freundlich auf eine Pause hin."
        />

        <div
          v-if="breakRemindersEnabled"
          class="px-4 pb-3.5"
        >
          <div class="pl-3 border-l-2 border-primary/25 max-w-xs">
            <AppInput
              v-model="settings.break_max_continuous_minutes"
              label="Erinnern nach"
              suffix="Min."
              type="number"
              size="sm"
              placeholder="90"
            />
          </div>
        </div>
      </div>

      <SettingsToggleRow
        v-model="breakLowRatioWarningsEnabled"
        label="Hinweis bei zu wenig Pausen anzeigen"
        description="Informiert dich, wenn im Verlauf des Tages bisher zu wenige Pausen erfasst wurden."
      />
    </div>
  </SettingsSectionCard>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { Coffee } from 'lucide-vue-next'
import { useSettings } from '../../../composables/useSettings'
import SettingsSectionCard from '../../../components/SettingsSectionCard.vue'
import SettingsToggleRow from '../../../components/SettingsToggleRow.vue'
import AppInput from '../../../../../shared/ui/AppInput.vue'

const { settings } = useSettings()

const createBooleanSetting = (key: string, defaultTrue = false) =>
  computed({
    get: () =>
      defaultTrue ? settings.value[key] !== 'false' : settings.value[key] === 'true',
    set: (val: boolean) => {
      settings.value[key] = val ? 'true' : 'false'
    },
  })

const pomodoroEnabled = createBooleanSetting('pomodoro_enabled')
const pomodoroPaidBreaks = createBooleanSetting('pomodoro_paid_breaks', true)
const breakRemindersEnabled = createBooleanSetting('break_reminders_enabled', true)
const breakLowRatioWarningsEnabled = createBooleanSetting('break_low_ratio_warnings_enabled', true)
</script>
