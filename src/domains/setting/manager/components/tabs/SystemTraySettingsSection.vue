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
        <div class="min-w-0 flex-1">
          <p class="text-xs font-medium text-text-main">
            Beim App-Start automatisch Zeiterfassung starten
          </p>
          <p class="text-[11px] text-text-muted leading-snug mt-0.5">
            Startet beim Öffnen von YATT automatisch eine Zeiterfassung, sofern noch kein Timer läuft.
          </p>
        </div>

        <AppSelect
          v-model="autoStartMode"
          :options="autoStartOptions"
          size="sm"
          trigger-class="w-56"
        />
      </div>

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
import { computed, onMounted, ref } from 'vue'
import * as E from 'fp-ts/Either'
import { AppWindow, RefreshCw } from 'lucide-vue-next'
import { useSettings } from '../../../composables/useSettings'
import { useAppUpdater } from '../../../../../shared/composables/useAppUpdater'
import { getAllActivities, type Activity } from '../../../../activity/api'
import { getProjects, type Project } from '../../../../project/api'
import SettingsSectionCard from '../../../components/SettingsSectionCard.vue'
import SettingsToggleRow from '../../../components/SettingsToggleRow.vue'
import AppButton from '../../../../../shared/ui/AppButton.vue'
import AppSelect, { type AppSelectOption } from '../../../../../shared/ui/AppSelect.vue'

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
const AUTO_START_OFF = '__off__'
const AUTO_START_LAST = '__last__'

const activities = ref<Activity[]>([])
const projects = ref<Project[]>([])

onMounted(async () => {
  const [activitiesRes, projectsRes] = await Promise.all([
    getAllActivities()(),
    getProjects()(),
  ])
  if (E.isRight(activitiesRes)) {
    activities.value = activitiesRes.right
  }
  if (E.isRight(projectsRes)) {
    projects.value = projectsRes.right
  }
})

const autoStartOptions = computed<AppSelectOption[]>(() => {
  const projectNames = new Map(projects.value.map((project) => [project.id, project.name]))
  const activityOptions: AppSelectOption[] = activities.value.map((activity, index) => {
    const projectName = projectNames.get(activity.project_id)
    return {
      value: activity.id,
      label: projectName ? `${projectName} > ${activity.name}` : activity.name,
      separatorBefore: index === 0,
    }
  })

  return [
    { value: AUTO_START_OFF, label: '—' },
    { value: AUTO_START_LAST, label: 'Letzte Tätigkeit' },
    ...activityOptions,
  ]
})

const autoStartMode = computed<string>({
  get: () => {
    if (settings.value.auto_start_tracking_on_launch !== 'true') {
      return AUTO_START_OFF
    }
    return settings.value.auto_start_tracking_activity_id || AUTO_START_LAST
  },
  set: (val: string) => {
    if (val === AUTO_START_OFF) {
      settings.value.auto_start_tracking_on_launch = 'false'
      return
    }
    settings.value.auto_start_tracking_on_launch = 'true'
    settings.value.auto_start_tracking_activity_id = val === AUTO_START_LAST ? '' : val
  },
})
</script>
