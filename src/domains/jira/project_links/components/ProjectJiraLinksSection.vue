<template>
  <div class="space-y-4">
    <div
      v-if="state.loading"
      class="py-8 text-center text-xs text-text-muted"
    >
      Jira-Projekte werden geladen...
    </div>

    <StatusBanner
      v-else-if="state.loadError"
      type="error"
      :text="state.loadError"
    />

    <EmptyStateCard
      v-else-if="state.connections.length === 0 && state.linkedProjects.length === 0"
      title="Keine Jira-Verbindung eingerichtet"
      description="Hinterlege zuerst eine Jira-Instanz in den Einstellungen, um Jira-Projekte zu verknüpfen."
      icon-bg-class="bg-blue-500/10 text-blue-500"
    >
      <template #icon>
        <Ticket class="w-5 h-5" />
      </template>
      <template #action>
        <AppButton
          variant="secondary"
          size="sm"
          @click="goToJiraSettings"
        >
          Zu den Jira-Einstellungen
        </AppButton>
      </template>
    </EmptyStateCard>

    <template v-else>
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <h4 class="text-xs font-semibold uppercase tracking-wider text-text-muted">
            Verknüpfte Jira-Projekte
          </h4>
          <span
            v-if="state.linkedProjects.length > 0"
            class="px-1.5 py-0.5 text-[11px] font-semibold rounded-full bg-surface-variant border border-border text-text-muted"
          >
            {{ state.linkedProjects.length }}
          </span>
        </div>

        <AppButton
          v-if="!showAddForm && state.connections.length > 0 && state.linkedProjects.length > 0"
          variant="secondary"
          size="sm"
          @click="openAddForm"
        >
          <Plus class="w-3.5 h-3.5 mr-1" />
          Jira-Projekt verknüpfen
        </AppButton>
      </div>

      <StatusBanner
        v-if="state.linkFeedback && !showAddForm"
        :type="state.linkFeedback.type"
        :text="state.linkFeedback.text"
        dismissible
        @dismiss="state.linkFeedback = null"
      />

      <LinkNewJiraProjectForm
        v-if="showAddForm"
        v-model:selected-connection-id="state.selectedConnectionId"
        v-model:search-query="state.searchQuery"
        v-model:selected-remote="state.selectedRemote"
        v-model:new-default-activity-id="state.newDefaultActivityId"
        v-model:new-sync-scope="state.newSyncScope"
        v-model:new-jql-filter="state.newJqlFilter"
        :connections="state.connections"
        :activities="state.activities"
        :searching-remote="state.searchingRemote"
        :remote-projects="state.remoteProjects"
        :search-error="state.searchError"
        :has-searched="state.hasSearched"
        :linking="state.linking"
        :link-feedback="state.linkFeedback"
        :is-already-linked="state.isAlreadyLinked"
        @search="state.searchRemote"
        @schedule-search="state.scheduleRemoteSearch"
        @link-and-sync="handleLinkAndSync"
        @cancel="closeAddForm"
      />

      <EmptyStateCard
        v-if="state.linkedProjects.length === 0 && !showAddForm"
        title="Noch kein Jira-Projekt verknüpft"
        description="Verknüpfe ein Jira-Projekt, um Tickets automatisch als Todos zu synchronisieren."
        icon-bg-class="bg-blue-500/10 text-blue-500"
      >
        <template #icon>
          <Ticket class="w-5 h-5" />
        </template>
        <template #action>
          <AppButton
            variant="primary"
            size="sm"
            @click="openAddForm"
          >
            <Plus class="w-3.5 h-3.5 mr-1.5" />
            Jira-Projekt verknüpfen
          </AppButton>
        </template>
      </EmptyStateCard>

      <div
        v-else-if="state.linkedProjects.length > 0"
        class="space-y-2.5"
      >
        <LinkedJiraProjectCard
          v-for="jp in state.linkedProjects"
          :key="jp.id"
          :jira-project="jp"
          :draft="state.drafts[jp.id]"
          :activities="state.activities"
          :show-connection="state.connections.length > 1"
          :is-dirty="state.isDraftDirty(jp)"
          :saving="Boolean(state.savingIds[jp.id])"
          :syncing="Boolean(state.syncingIds[jp.id])"
          :unlinking="Boolean(state.unlinkingIds[jp.id])"
          :feedback="state.feedbackById[jp.id]"
          @update:draft="state.drafts[jp.id] = $event"
          @save="runAction((id) => state.saveDraft(id, jp.id))"
          @reset="state.resetDraft(jp)"
          @sync="runAction((id) => state.syncSingle(id, jp.id))"
          @unlink="confirmUnlink(jp)"
        />
      </div>
    </template>

    <ConfirmDialog ref="confirmDialogRef" />
  </div>
</template>

<script setup lang="ts">
import { reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { Plus, Ticket } from 'lucide-vue-next'
import ConfirmDialog from '../../../../core/components/ConfirmDialog.vue'
import AppButton from '../../../../shared/ui/AppButton.vue'
import EmptyStateCard from '../../../../shared/ui/EmptyStateCard.vue'
import StatusBanner from '../../../../shared/ui/StatusBanner.vue'
import type { JiraProjectDto } from '../../api'
import { useProjectJiraLinks } from '../composables/useProjectJiraLinks'
import LinkedJiraProjectCard from './LinkedJiraProjectCard.vue'
import LinkNewJiraProjectForm from './LinkNewJiraProjectForm.vue'

const props = defineProps<{
  projectId: string
}>()

const emit = defineEmits<{
  (e: 'updated'): void
  (e: 'navigate-settings'): void
}>()

const router = useRouter()
const confirmDialogRef = ref<InstanceType<typeof ConfirmDialog> | null>(null)
const state = reactive(useProjectJiraLinks())
const showAddForm = ref(false)

watch(
  () => props.projectId,
  (projectId) => {
    showAddForm.value = false
    if (projectId) void state.loadForProject(projectId)
  },
  { immediate: true }
)

const openAddForm = () => {
  state.linkFeedback = null
  state.selectedRemote = null
  showAddForm.value = true
}

const closeAddForm = () => {
  showAddForm.value = false
  state.selectedRemote = null
}

const runAction = async (action: (projectId: string) => Promise<void>) => {
  await action(props.projectId)
  emit('updated')
}

const handleLinkAndSync = async () => {
  const linked = await state.linkAndSync(props.projectId)
  if (linked) {
    showAddForm.value = false
    emit('updated')
  }
}

const confirmUnlink = async (jp: JiraProjectDto) => {
  const confirmed = await confirmDialogRef.value?.open(
    `Möchtest du die Verknüpfung zu "${jp.jira_project_key}" wirklich trennen?`
  )
  if (!confirmed) return
  await runAction((id) => state.unlinkSingle(id, jp.id))
}

const goToJiraSettings = () => {
  emit('navigate-settings')
  void router.push('/settings?tab=jira')
}
</script>
