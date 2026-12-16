<template>
  <div class="space-y-5">
    <SettingsTabHeader
      title="Jira-Integration"
      description="Verbinde Jira Cloud oder Jira Server / Data Center und synchronisiere Tickets parallel zu GitLab."
      :icon="Ticket"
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
      class="flex items-center gap-2 p-3 rounded-xl bg-success/10 border border-success/30 text-success text-xs font-medium"
    >
      <CheckCircle2 class="w-4 h-4 shrink-0" />
      <span>
        Sync abgeschlossen: {{ syncResult.synced_repos }} {{ syncResult.synced_repos === 1 ? 'Quelle' : 'Quellen' }}, +{{ syncResult.created_todos }} neu, {{ syncResult.updated_todos }} aktualisiert, {{ syncResult.closed_todos }} geschlossen
      </span>
    </div>

    <div
      v-if="syncError"
      class="flex items-center gap-2 p-3 rounded-xl bg-danger/10 border border-danger/30 text-danger text-xs"
    >
      <AlertCircle class="w-4 h-4 shrink-0" />
      <span>{{ syncError }}</span>
    </div>

    <SettingsSectionCard
      title="Jira-Instanzen"
      description="Verknüpfe Jira-Projekte anschließend direkt in der Projektverwaltung."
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
          Noch keine Jira-Verbindung eingerichtet. Füge deine erste Instanz hinzu, um Tickets als To-dos zu synchronisieren.
        </div>

        <div
          v-else
          class="space-y-2"
        >
          <JiraConnectionCard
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
            API-Tokens &amp; PATs werden sicher im Windows-Tresor gespeichert. Das Auto-Sync-Intervall wird zentral unter „Synchronisation“ konfiguriert.
          </span>
        </div>
      </div>
    </SettingsSectionCard>

    <DefaultLaneSelectCard
      title="Standard-Lane für neue Jira-Tickets"
      description="Status-Spalte für neue Jira-Tickets, wenn kein Jira-Status-Mapping zutrifft."
      :fields="[
        { settingKey: 'jira_default_issue_status_id', label: 'Neue Jira-Tickets' },
      ]"
    />

    <BidirectionalSyncSettingsCard provider="jira" />

    <JiraConnectionDialog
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
  Plus,
  RefreshCw,
  Server,
  ShieldCheck,
  Ticket,
} from 'lucide-vue-next'
import ConfirmDialog from '../../../../core/components/ConfirmDialog.vue'
import AppButton from '../../../../shared/ui/AppButton.vue'
import type { JiraConnectionDto } from '../../api'
import { useJiraSettings } from '../composables/useJiraSettings'
import SettingsTabHeader from '../../../setting/components/SettingsTabHeader.vue'
import SettingsSectionCard from '../../../setting/components/SettingsSectionCard.vue'
import DefaultLaneSelectCard from '../../../setting/components/DefaultLaneSelectCard.vue'
import BidirectionalSyncSettingsCard from '../../../setting/components/BidirectionalSyncSettingsCard.vue'
import JiraConnectionCard from './JiraConnectionCard.vue'
import JiraConnectionDialog from './JiraConnectionDialog.vue'

const {
  connections,
  loadingConnections,
  connectionsError,
  syncingAll,
  syncResult,
  syncError,
  loadConnections,
  testConnection,
  saveConnection,
  removeConnection,
  syncAllNow,
} = useJiraSettings()

const dialogOpen = ref(false)
const editingConnection = ref<JiraConnectionDto | null>(null)
const confirmDialogRef = ref<InstanceType<typeof ConfirmDialog> | null>(null)

const openCreateDialog = () => {
  editingConnection.value = null
  dialogOpen.value = true
}

const openEditDialog = (conn: JiraConnectionDto) => {
  editingConnection.value = conn
  dialogOpen.value = true
}

const confirmDelete = async (conn: JiraConnectionDto) => {
  const confirmed = await confirmDialogRef.value?.open(
    `Möchtest du die Jira-Verbindung "${conn.name}" wirklich löschen? Verknüpfte Jira-Projekte werden dabei ebenfalls entfernt.`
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
