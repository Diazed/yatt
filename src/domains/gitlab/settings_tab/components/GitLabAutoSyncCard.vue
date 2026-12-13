<template>
  <SettingsSectionCard
    title="Hintergrund-Synchronisation"
    description="Gilt gemeinsam für alle eingerichteten GitLab- und Jira-Verbindungen."
    :icon="RefreshCw"
    no-padding
  >
    <div class="divide-y divide-border/60">
      <div class="p-4">
        <div class="max-w-xs">
          <AppSelect
            v-model="syncIntervalMinutes"
            label="Auto-Sync-Intervall"
            size="sm"
            class="w-full"
            :options="[
              { value: '0', label: 'Aus – nur manuell' },
              { value: '5', label: 'Alle 5 Minuten' },
              { value: '15', label: 'Alle 15 Minuten' },
              { value: '30', label: 'Alle 30 Minuten' },
              { value: '60', label: 'Alle 60 Minuten' },
            ]"
          />
        </div>
      </div>

      <SettingsToggleRow
        v-model="syncOnStartup"
        label="Beim Start von YATT automatisch synchronisieren"
        description="Lädt direkt nach dem Öffnen der App aktuelle Issues und Tickets nach."
      />
    </div>
  </SettingsSectionCard>
</template>

<script setup lang="ts">
import { RefreshCw } from 'lucide-vue-next'
import AppSelect from '../../../../shared/ui/AppSelect.vue'
import SettingsSectionCard from '../../../setting/components/SettingsSectionCard.vue'
import SettingsToggleRow from '../../../setting/components/SettingsToggleRow.vue'

const syncIntervalMinutes = defineModel<string>('syncIntervalMinutes', {
  required: true,
})
const syncOnStartup = defineModel<boolean>('syncOnStartup', {
  required: true,
})
</script>
