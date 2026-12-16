<template>
  <div class="space-y-5">
    <SettingsTabHeader
      title="Reporting & Export"
      description="Passe Standardzeitraum sowie Zahlen- und Zeitformate an."
      :icon="FileBarChart2"
    />

    <SettingsSectionCard
      title="Standardwerte & Formate"
      description="Legt die Vorauswahl beim Öffnen des Reportings und das Exportformat fest."
      :icon="SlidersHorizontal"
    >
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <AppSelect
          v-model="settings.reporting_default_date_range"
          label="Standard-Zeitraum"
          size="sm"
          class="w-full"
          :options="dateRangePresets.map((p) => ({ value: p.value, label: p.title }))"
        />

        <AppSelect
          v-model="settings.reporting_time_format"
          label="Zeitanzeige im Report"
          size="sm"
          class="w-full"
          :options="timeFormatOptions"
        />

        <AppSelect
          v-model="settings.reporting_number_format"
          label="Zahlenformat"
          size="sm"
          class="w-full"
          :options="numberFormatOptions"
        />
      </div>
    </SettingsSectionCard>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { FileBarChart2, SlidersHorizontal } from 'lucide-vue-next'
import { useSettings } from '../../../composables/useSettings'
import SettingsTabHeader from '../../../components/SettingsTabHeader.vue'
import SettingsSectionCard from '../../../components/SettingsSectionCard.vue'
import AppSelect from '../../../../../shared/ui/AppSelect.vue'

const { settings } = useSettings()

const numberFormatOptions = [
  { value: 'eu', label: 'Europäisch · Komma', description: 'Beispiel: 1,50' },
  { value: 'us', label: 'Amerikanisch · Punkt', description: 'Beispiel: 1.50' },
]

const timeFormatOptions = computed(() => [
  { value: 'hhmm', label: 'Stunden & Minuten · 1h 30m' },
  {
    value: 'decimal',
    label:
      settings.value.reporting_number_format === 'us'
        ? 'Dezimal · 1.50 h'
        : 'Dezimal · 1,50 h',
  },
])

const dateRangePresets = [
  { title: 'Heute', value: 'today' },
  { title: 'Gestern', value: 'yesterday' },
  { title: 'Diese Woche', value: 'this_week' },
  { title: 'Letzte Woche', value: 'last_week' },
  { title: 'Dieser Monat', value: 'this_month' },
  { title: 'Letzter Monat', value: 'last_month' },
]
</script>
