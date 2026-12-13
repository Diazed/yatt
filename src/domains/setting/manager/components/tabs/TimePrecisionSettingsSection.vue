<template>
  <SettingsSectionCard
    title="Zeitdarstellung"
    description="Sekunden werden immer sekundengenau gespeichert und berechnet."
    :icon="Timer"
    no-padding
  >
    <SettingsToggleRow
      v-model="showSeconds"
      label="Sekunden in Zeitanzeigen & Zeitfeldern anzeigen"
      description="Steuert, ob :ss bzw. Xs in Zeitanzeigen und Zeitfeldern sichtbar ist."
    />
  </SettingsSectionCard>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { Timer } from 'lucide-vue-next'
import { useSettings } from '../../../composables/useSettings'
import SettingsSectionCard from '../../../components/SettingsSectionCard.vue'
import SettingsToggleRow from '../../../components/SettingsToggleRow.vue'

const { settings } = useSettings()

const showSeconds = computed({
  get: () => settings.value.show_seconds === 'true',
  set: (val: boolean) => {
    settings.value.show_seconds = val ? 'true' : 'false'
  },
})
</script>
