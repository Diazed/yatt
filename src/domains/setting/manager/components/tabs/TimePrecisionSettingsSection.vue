<template>
  <SettingsSectionCard
    title="Zeitdarstellung"
    :icon="Timer"
    no-padding
  >
    <SettingsToggleRow
      v-model="showSeconds"
      label="Sekunden anzeigen"
      description="Zeigt Sekunden bei Uhrzeiten und Zeitspannen mit an."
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
