<template>
  <div class="space-y-5">
    <SettingsTabHeader
      title="GitLab-Integration"
      description="Verbinde eine oder mehrere GitLab-Instanzen und konfiguriere die automatische Issue- und MR-Synchronisation."
      :icon="GitBranch"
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
      title="GitLab-Instanzen"
      description="Verknüpfe Repositories anschließend direkt in der Projektverwaltung."
      :icon="Server"
    >
      <template #actions>
        <AppButton
          variant="primary"
          size="sm"
          @click="openCreateDialog"
        >
          <Plus class="w-3.5 h-3.5 mr-1" />
          Verbindung hinzufügen
        </AppButton>
      </template>

      <div class="space-y-3">
        <div
          v-if="connectionsError"
          class="flex items-center gap-2 p-3 rounded-lg bg-danger/10 border border-danger/30 text-danger text-xs"
        >
          <AlertCircle class="w-4 h-4 shrink-0" />
          <span>{{ connectionsError }}</span>
        </div>

        <div
          v-if="loadingConnections"
          class="py-6 text-center text-xs text-text-muted"
        >
          Verbindungen werden geladen...
        </div>

        <div
          v-else-if="connections.length === 0"
          class="p-5 rounded-xl border border-dashed border-border bg-surface text-center text-xs text-text-muted"
        >
          Noch keine GitLab-Verbindung eingerichtet. Füge deine erste Instanz hinzu, um Issues als To-dos zu synchronisieren.
        </div>

        <div
          v-else
          class="space-y-2"
        >
          <GitLabConnectionCard
            v-for="conn in connections"
            :key="conn.id"
            :connection="conn"
            @edit="openEditDialog(conn)"
            @delete="confirmDelete(conn)"
          />
        </div>

        <div class="flex items-center gap-2 pt-2 border-t border-border/60 text-[11px] text-text-muted">
          <ShieldCheck class="w-3.5 h-3.5 text-primary shrink-0" />
          <span>
            Tokens werden sicher im Windows-Tresor abgelegt. Scope:
            <code class="font-mono text-text-main">read_api</code> (Lesen) oder
            <code class="font-mono text-text-main">api</code> (bidirektional).
          </span>
        </div>
      </div>
    </SettingsSectionCard>

    <GitLabAutoSyncCard
      v-model:sync-interval-minutes="syncIntervalMinutes"
      v-model:sync-on-startup="syncOnStartup"
    />

    <DefaultLaneSelectCard
      title="Standard-Lanes für neue Einträge"
      description="Status-Spalte für neue GitLab-Issues und Merge Requests, sofern kein Label direkt einer Lane zugeordnet ist."
      :fields="[
        { settingKey: 'gitlab_default_issue_status_id', label: 'Neue GitLab-Issues' },
        { settingKey: 'gitlab_default_mr_status_id', label: 'Neue Merge Requests' },
      ]"
    />

    <BidirectionalSyncSettingsCard provider="gitlab" />

    <GitLabConnectionDialog
      v-model="dialogOpen"
      :connection="editingConnection"
      :test-connection-fn="testConnection"
      :save-connection-fn="saveConnection"
    />

    <ConfirmDialog ref="confirmDialogRef" />
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import {
  AlertCircle,
  CheckCircle2,
  GitBranch,
  Plus,
  RefreshCw,
  Server,
  ShieldCheck,
} from 'lucide-vue-next'
import ConfirmDialog from '../../../../core/components/ConfirmDialog.vue'
import AppButton from '../../../../shared/ui/AppButton.vue'
import type { GitLabConnectionDto, SyncResultDto } from '../../api'
import { useGitLabSettings } from '../composables/useGitLabSettings'
import SettingsTabHeader from '../../../setting/components/SettingsTabHeader.vue'
import SettingsSectionCard from '../../../setting/components/SettingsSectionCard.vue'
import DefaultLaneSelectCard from '../../../setting/components/DefaultLaneSelectCard.vue'
import BidirectionalSyncSettingsCard from '../../../setting/components/BidirectionalSyncSettingsCard.vue'
import GitLabAutoSyncCard from './GitLabAutoSyncCard.vue'
import GitLabConnectionCard from './GitLabConnectionCard.vue'
import GitLabConnectionDialog from './GitLabConnectionDialog.vue'

const {
  connections,
  loadingConnections,
  connectionsError,
  syncingAll,
  syncResult,
  syncError,
  syncIntervalMinutes,
  syncOnStartup,
  loadConnections,
  testConnection,
  saveConnection,
  removeConnection,
  syncAllNow,
} = useGitLabSettings()

const dialogOpen = ref(false)
const editingConnection = ref<GitLabConnectionDto | null>(null)
const confirmDialogRef = ref<InstanceType<typeof ConfirmDialog> | null>(null)

const formatSyncSummary = (result: SyncResultDto): string => {
  const reopenedPart =
    result.reopened_todos > 0 ? `, ${result.reopened_todos} wieder geöffnet` : ''
  return `${result.synced_repos} Repos synchronisiert: +${result.created_todos} neu, ${result.updated_todos} aktualisiert, ${result.closed_todos} geschlossen${reopenedPart}`
}

const openCreateDialog = () => {
  editingConnection.value = null
  dialogOpen.value = true
}

const openEditDialog = (conn: GitLabConnectionDto) => {
  editingConnection.value = conn
  dialogOpen.value = true
}

const confirmDelete = async (conn: GitLabConnectionDto) => {
  const confirmed = await confirmDialogRef.value?.open(
    `Möchtest du die GitLab-Verbindung "${conn.name}" wirklich löschen? Verknüpfte Repositories werden dabei ebenfalls entfernt.`
  )
  if (!confirmed) return

  const res = await removeConnection(conn.id)
  if (!res.ok) {
    connectionsError.value = res.error
  }
}

onMounted(() => {
  void loadConnections()
})
</script>
