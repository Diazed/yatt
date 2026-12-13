<template>
  <div class="space-y-4">
    <div
      v-if="state.loading"
      class="py-8 text-center text-xs text-text-muted"
    >
      GitLab-Repositories werden geladen...
    </div>

    <StatusBanner
      v-else-if="state.loadError"
      type="error"
      :text="state.loadError"
    />

    <EmptyStateCard
      v-else-if="state.connections.length === 0 && state.linkedRepos.length === 0"
      title="Keine GitLab-Verbindung eingerichtet"
      description="Hinterlege zuerst eine GitLab-Instanz in den Einstellungen, um Repositories zu verknüpfen."
      icon-bg-class="bg-orange-500/10 text-orange-500"
    >
      <template #icon>
        <GitBranch class="w-5 h-5" />
      </template>
      <template #action>
        <AppButton
          variant="secondary"
          size="sm"
          @click="goToGitLabSettings"
        >
          Zu den GitLab-Einstellungen
        </AppButton>
      </template>
    </EmptyStateCard>

    <template v-else>
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <h4 class="text-xs font-semibold uppercase tracking-wider text-text-muted">
            Verknüpfte Repositories
          </h4>
          <span
            v-if="state.linkedRepos.length > 0"
            class="px-1.5 py-0.5 text-[11px] font-semibold rounded-full bg-surface-variant border border-border text-text-muted"
          >
            {{ state.linkedRepos.length }}
          </span>
        </div>

        <AppButton
          v-if="!showAddForm && state.connections.length > 0 && state.linkedRepos.length > 0"
          variant="secondary"
          size="sm"
          @click="openAddForm"
        >
          <Plus class="w-3.5 h-3.5 mr-1" />
          Repository verknüpfen
        </AppButton>
      </div>

      <StatusBanner
        v-if="state.linkFeedback && !showAddForm"
        :type="state.linkFeedback.type"
        :text="state.linkFeedback.text"
        dismissible
        @dismiss="state.linkFeedback = null"
      />

      <LinkNewGitLabRepoForm
        v-if="showAddForm"
        v-model:selected-connection-id="state.selectedConnectionId"
        v-model:search-query="state.searchQuery"
        v-model:selected-remote-project="state.selectedRemoteProject"
        v-model:new-default-activity-id="state.newDefaultActivityId"
        v-model:new-sync-scope="state.newSyncScope"
        v-model:new-label-filter="state.newLabelFilter"
        v-model:new-exclude-label-filter="state.newExcludeLabelFilter"
        v-model:new-sync-merge-requests="state.newSyncMergeRequests"
        v-model:new-mr-sync-scope="state.newMrSyncScope"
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
        v-if="state.linkedRepos.length === 0 && !showAddForm"
        title="Noch kein Repository verknüpft"
        description="Verknüpfe ein GitLab-Repository, um Issues und Merge Requests automatisch als Todos zu synchronisieren."
        icon-bg-class="bg-orange-500/10 text-orange-500"
      >
        <template #icon>
          <GitBranch class="w-5 h-5" />
        </template>
        <template #action>
          <AppButton
            variant="primary"
            size="sm"
            @click="openAddForm"
          >
            <Plus class="w-3.5 h-3.5 mr-1.5" />
            Repository verknüpfen
          </AppButton>
        </template>
      </EmptyStateCard>

      <div
        v-else-if="state.linkedRepos.length > 0"
        class="space-y-2.5"
      >
        <LinkedGitLabRepoCard
          v-for="repo in state.linkedRepos"
          :key="repo.id"
          :repo="repo"
          :draft="state.repoDrafts[repo.id]"
          :activities="state.activities"
          :show-connection="state.connections.length > 1"
          :is-dirty="state.isDraftDirty(repo)"
          :saving="Boolean(state.savingRepoIds[repo.id])"
          :syncing="Boolean(state.syncingRepoIds[repo.id])"
          :unlinking="Boolean(state.unlinkingRepoIds[repo.id])"
          :feedback="state.repoFeedback[repo.id]"
          @update:draft="state.repoDrafts[repo.id] = $event"
          @save="runProjectAction((id) => state.saveRepoDraft(id, repo.id))"
          @reset="state.resetRepoDraft(repo)"
          @sync="runProjectAction((id) => state.syncSingleRepo(id, repo.id))"
          @unlink="confirmUnlink(repo)"
        />
      </div>
    </template>

    <ConfirmDialog ref="confirmDialogRef" />
  </div>
</template>

<script setup lang="ts">
import { reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { GitBranch, Plus } from 'lucide-vue-next'
import ConfirmDialog from '../../../../core/components/ConfirmDialog.vue'
import AppButton from '../../../../shared/ui/AppButton.vue'
import EmptyStateCard from '../../../../shared/ui/EmptyStateCard.vue'
import StatusBanner from '../../../../shared/ui/StatusBanner.vue'
import type { GitLabRepoDto } from '../../api'
import { useProjectGitLabRepos } from '../composables/useProjectGitLabRepos'
import LinkedGitLabRepoCard from './LinkedGitLabRepoCard.vue'
import LinkNewGitLabRepoForm from './LinkNewGitLabRepoForm.vue'

const props = defineProps<{
  projectId: string
}>()

const emit = defineEmits<{
  (e: 'updated'): void
  (e: 'navigate-settings'): void
}>()

const router = useRouter()
const confirmDialogRef = ref<InstanceType<typeof ConfirmDialog> | null>(null)
const state = reactive(useProjectGitLabRepos())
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
  state.selectedRemoteProject = null
  showAddForm.value = true
}

const closeAddForm = () => {
  showAddForm.value = false
  state.selectedRemoteProject = null
}

const runProjectAction = async (action: (projectId: string) => Promise<void>) => {
  await action(props.projectId)
  emit('updated')
}

const handleLinkAndSync = async () => {
  const linked = await state.linkAndSyncRepo(props.projectId)
  if (linked) {
    showAddForm.value = false
    emit('updated')
  }
}

const confirmUnlink = async (repo: GitLabRepoDto) => {
  const confirmed = await confirmDialogRef.value?.open(
    `Möchtest du die Verknüpfung zu "${repo.path_with_namespace}" wirklich trennen?`
  )
  if (!confirmed) return
  await runProjectAction((id) => state.unlinkSingleRepo(id, repo.id))
}

const goToGitLabSettings = () => {
  emit('navigate-settings')
  void router.push('/settings?tab=gitlab')
}
</script>
