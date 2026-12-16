<template>
  <div class="space-y-5">
    <SettingsTabHeader
      title="Synchronisation"
      description="Übergeordnete Hintergrund-Synchronisation für GitLab und Jira"
      :icon="RefreshCw"
    >
      <template #actions>
        <AppButton
          variant="secondary"
          size="sm"
          :loading="syncingAll"
          @click="syncAllNow"
        >
          <RefreshCw :class="['w-3.5 h-3.5 mr-1', syncingAll && 'animate-spin']" />
          Jetzt synchronisieren
        </AppButton>
      </template>
    </SettingsTabHeader>

    <div
      v-if="syncResult"
      class="p-3 rounded-xl border text-xs space-y-1.5"
      :class="
        syncResult.errors.length > 0
          ? 'bg-warning/10 border-warning/30 text-text-main'
          : 'bg-success/10 border-success/30 text-success'
      "
    >
      <div class="flex items-center gap-2 font-medium">
        <CheckCircle2 class="w-4 h-4 shrink-0" />
        <span>{{ formatSyncSummary(syncResult) }}</span>
      </div>
      <ul
        v-if="syncResult.errors.length > 0"
        class="list-disc pl-5 text-danger space-y-0.5"
      >
        <li
          v-for="(err, idx) in syncResult.errors"
          :key="idx"
        >
          {{ err }}
        </li>
      </ul>
    </div>

    <div
      v-if="syncError"
      class="flex items-start gap-2 p-3 rounded-xl bg-danger/10 border border-danger/30 text-danger text-xs"
    >
      <AlertCircle class="w-4 h-4 shrink-0 mt-0.5" />
      <span>{{ syncError }}</span>
    </div>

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

    <SettingsSectionCard
      title="Verbundene Integrationen"
      description="Schnellübersicht deiner eingerichteten Verbindungen und verknüpften Quellen."
      :icon="Plug"
      no-padding
    >
      <div class="divide-y divide-border/60">
        <div
          v-for="item in integrationRows"
          :key="item.tab"
          class="flex items-center justify-between gap-3 px-4 py-3"
        >
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-8 h-8 rounded-lg bg-surface-variant/60 text-text-main flex items-center justify-center shrink-0">
              <component
                :is="item.icon"
                class="w-4 h-4"
              />
            </div>
            <div class="min-w-0">
              <div class="text-xs font-semibold text-text-main">
                {{ item.label }}
              </div>
              <div class="text-[11px] text-text-muted truncate">
                {{ loadingCounts ? 'Wird geladen...' : item.summary }}
              </div>
            </div>
          </div>

          <AppButton
            variant="secondary"
            size="sm"
            @click="emit('navigate-tab', item.tab)"
          >
            Verwalten
            <ChevronRight class="w-3.5 h-3.5 ml-1" />
          </AppButton>
        </div>
      </div>
    </SettingsSectionCard>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue'
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  GitBranch,
  Plug,
  RefreshCw,
  Ticket,
} from 'lucide-vue-next'
import AppButton from '../../../../../shared/ui/AppButton.vue'
import AppSelect from '../../../../../shared/ui/AppSelect.vue'
import type { SyncResultDto } from '../../../../gitlab/api'
import SettingsSectionCard from '../../../components/SettingsSectionCard.vue'
import SettingsTabHeader from '../../../components/SettingsTabHeader.vue'
import SettingsToggleRow from '../../../components/SettingsToggleRow.vue'
import { useIntegrationsSyncSettings } from '../../composables/useIntegrationsSyncSettings'

const emit = defineEmits<{
  (e: 'navigate-tab', tab: 'gitlab' | 'jira'): void
}>()

const {
  syncIntervalMinutes,
  syncOnStartup,
  gitlabConnectionCount,
  gitlabRepoCount,
  jiraConnectionCount,
  jiraProjectCount,
  loadingCounts,
  syncingAll,
  syncResult,
  syncError,
  loadIntegrationCounts,
  syncAllNow,
} = useIntegrationsSyncSettings()

const formatCount = (count: number, singular: string, plural: string) =>
  `${count} ${count === 1 ? singular : plural}`

const integrationRows = computed(() => [
  {
    tab: 'gitlab' as const,
    label: 'GitLab',
    icon: GitBranch,
    summary: `${formatCount(gitlabConnectionCount.value, 'Verbindung', 'Verbindungen')} · ${formatCount(gitlabRepoCount.value, 'Repository', 'Repositories')}`,
  },
  {
    tab: 'jira' as const,
    label: 'Jira',
    icon: Ticket,
    summary: `${formatCount(jiraConnectionCount.value, 'Verbindung', 'Verbindungen')} · ${formatCount(jiraProjectCount.value, 'Projekt', 'Projekte')}`,
  },
])

const formatSyncSummary = (result: SyncResultDto): string => {
  const sources = formatCount(result.synced_repos, 'Quelle', 'Quellen')
  const reopened = result.reopened_todos > 0 ? `, ${result.reopened_todos} wieder geöffnet` : ''
  return `${sources} synchronisiert: +${result.created_todos} neu, ${result.updated_todos} aktualisiert, ${result.closed_todos} geschlossen${reopened}`
}

onMounted(() => {
  void loadIntegrationCounts()
})
</script>
