<template>
  <SettingsSectionCard
    title="System Tray, Autostart & Updates"
    description="Lege fest, wie sich YATT beim Systemstart, Minimieren, Schließen und bei Updates verhält."
    :icon="AppWindow"
    no-padding
  >
    <div class="divide-y divide-border/60">
      <div>
        <SettingsToggleRow
          v-model="autostartEnabled"
          label="Mit Windows automatisch starten"
          description="Startet YATT automatisch nach der Anmeldung am Computer."
        />
        <div
          v-if="autostartEnabled"
          class="border-t border-border/50 bg-surface-variant/30 pl-5"
        >
          <SettingsToggleRow
            v-model="startMinimizedToTray"
            label="Beim Autostart direkt im System Tray starten"
            compact
          />
        </div>
      </div>

      <SettingsToggleRow
        v-model="minimizeToTray"
        label="Beim Minimieren ins System Tray ausblenden"
        description="Blendet das Fenster beim Minimieren aus der Taskleiste aus und hält YATT im System Tray."
      />

      <SettingsToggleRow
        v-model="closeToTray"
        label="Beim Schließen ins System Tray minimieren"
        description="Minimiert die App beim Klick auf das Schließen-Symbol ins System Tray, statt sie zu beenden."
      />

      <div class="px-4 py-3 flex items-center justify-between gap-4 flex-wrap">
        <div class="min-w-0">
          <p class="text-xs font-medium text-text-main">
            Automatische Updates
          </p>
          <p class="text-[11px] text-text-muted">
            <span
              v-if="availableUpdate"
              class="text-primary font-medium"
            >
              Version v{{ availableUpdate.version }} ist verfügbar.
            </span>
            <span
              v-else-if="upToDate"
              class="text-success font-medium"
            >
              YATT ist auf dem neuesten Stand.
            </span>
            <span
              v-else-if="updateError"
              class="text-danger"
            >
              {{ updateError }}
            </span>
            <span v-else>
              Prüft beim Start automatisch über GitHub Releases auf neue Versionen.
            </span>
          </p>
        </div>

        <AppButton
          v-if="availableUpdate"
          variant="primary"
          size="sm"
          :loading="installing"
          @click="downloadAndInstall"
        >
          v{{ availableUpdate.version }} installieren
        </AppButton>
        <AppButton
          v-else
          variant="secondary"
          size="sm"
          :loading="checking"
          @click="checkUpdates(false)"
        >
          <RefreshCw class="w-3.5 h-3.5 mr-1.5" />
          Nach Updates suchen
        </AppButton>
      </div>
    </div>
  </SettingsSectionCard>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { AppWindow, RefreshCw } from 'lucide-vue-next'
import { useSettings } from '../../../composables/useSettings'
import { useAppUpdater } from '../../../../../shared/composables/useAppUpdater'
import SettingsSectionCard from '../../../components/SettingsSectionCard.vue'
import SettingsToggleRow from '../../../components/SettingsToggleRow.vue'
import AppButton from '../../../../../shared/ui/AppButton.vue'

const { settings } = useSettings()
const {
  availableUpdate,
  checking,
  installing,
  upToDate,
  updateError,
  checkUpdates,
  downloadAndInstall,
} = useAppUpdater()

const createBooleanSetting = (key: string) =>
  computed({
    get: () => settings.value[key] === 'true',
    set: (val: boolean) => {
      settings.value[key] = val ? 'true' : 'false'
    },
  })

const autostartEnabled = createBooleanSetting('autostart_enabled')
const startMinimizedToTray = createBooleanSetting('start_minimized_to_tray')
const minimizeToTray = createBooleanSetting('minimize_to_tray')
const closeToTray = createBooleanSetting('close_to_tray')
</script>
