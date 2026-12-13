<template>
  <SettingsSectionCard
    title="Meetings"
    description="Steuere Überziehungs-Hinweise und die Sichtbarkeit anstehender Meetings in der Topbar."
    :icon="CalendarClock"
    no-padding
  >
    <div class="divide-y divide-border/60">
      <SettingsToggleRow
        v-model="disableMeetingOvertimePopup"
        label="Überziehungs-Erinnerung deaktivieren"
        description="Unterdrückt das Hinweisfenster, wenn ein laufendes Meeting länger dauert als geplant."
      />

      <div class="p-4">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl items-end">
          <AppSelect
            v-model="visibilityMode"
            label="Meeting-Indikator in der Topbar"
            size="sm"
            class="w-full"
            :options="visibilityOptions"
          />

          <AppInput
            v-if="visibilityMode === MODE_MINUTES"
            :model-value="minutesDraft"
            label="Minuten vor Beginn"
            suffix="Min."
            type="number"
            size="sm"
            min="1"
            max="1440"
            placeholder="30"
            @update:model-value="onMinutesInput"
            @blur="normalizeMinutes"
          />
        </div>
      </div>
    </div>
  </SettingsSectionCard>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { CalendarClock } from 'lucide-vue-next'
import { useSettings } from '../../../composables/useSettings'
import SettingsSectionCard from '../../../components/SettingsSectionCard.vue'
import SettingsToggleRow from '../../../components/SettingsToggleRow.vue'
import AppSelect from '../../../../../shared/ui/AppSelect.vue'
import AppInput from '../../../../../shared/ui/AppInput.vue'

const MODE_OFF = 'off'
const MODE_ALWAYS = 'always'
const MODE_MINUTES = 'minutes'
const DEFAULT_MINUTES = 30
const MIN_MINUTES = 1
const MAX_MINUTES = 1440

const visibilityOptions = [
  { value: MODE_OFF, label: 'Deaktiviert' },
  { value: MODE_ALWAYS, label: 'Immer', description: 'Alle heutigen Meetings' },
  { value: MODE_MINUTES, label: 'Ab bestimmter Vorlaufzeit', description: 'Angabe in Minuten' },
]

const { settings } = useSettings()

const clampMinutes = (raw: string | undefined): number => {
  const parsed = Number.parseInt(String(raw ?? ''), 10)
  if (Number.isNaN(parsed) || parsed < MIN_MINUTES) {
    return DEFAULT_MINUTES
  }
  return Math.min(MAX_MINUTES, parsed)
}

const isNumericMinutes = (raw: string | undefined): boolean => {
  if (!raw || raw === MODE_OFF || raw === MODE_ALWAYS) {
    return false
  }
  const parsed = Number.parseInt(raw, 10)
  return !Number.isNaN(parsed) && parsed >= MIN_MINUTES
}

const minutesDraft = ref(
  isNumericMinutes(settings.value.upcoming_meeting_visibility)
    ? String(clampMinutes(settings.value.upcoming_meeting_visibility))
    : String(DEFAULT_MINUTES)
)

watch(
  () => settings.value.upcoming_meeting_visibility,
  (val) => {
    if (isNumericMinutes(val)) {
      minutesDraft.value = String(clampMinutes(val))
    }
  }
)

const disableMeetingOvertimePopup = computed({
  get: () => settings.value.disable_meeting_overtime_popup === 'true',
  set: (val: boolean) => {
    settings.value.disable_meeting_overtime_popup = val ? 'true' : 'false'
  },
})

const visibilityMode = computed({
  get: (): string => {
    const raw = settings.value.upcoming_meeting_visibility
    if (raw === MODE_OFF) return MODE_OFF
    if (!raw || raw === MODE_ALWAYS) return MODE_ALWAYS
    return MODE_MINUTES
  },
  set: (mode: string) => {
    if (mode === MODE_OFF || mode === MODE_ALWAYS) {
      settings.value.upcoming_meeting_visibility = mode
      return
    }
    const next = String(clampMinutes(minutesDraft.value))
    minutesDraft.value = next
    settings.value.upcoming_meeting_visibility = next
  },
})

const onMinutesInput = (val: string) => {
  minutesDraft.value = val
  const parsed = Number.parseInt(val, 10)
  if (!Number.isNaN(parsed) && parsed >= MIN_MINUTES) {
    settings.value.upcoming_meeting_visibility = String(Math.min(MAX_MINUTES, parsed))
  }
}

const normalizeMinutes = () => {
  const normalized = String(clampMinutes(minutesDraft.value))
  minutesDraft.value = normalized
  if (visibilityMode.value === MODE_MINUTES) {
    settings.value.upcoming_meeting_visibility = normalized
  }
}
</script>
