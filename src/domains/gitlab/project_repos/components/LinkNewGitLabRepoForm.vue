<template>
  <section class="rounded-xl border border-primary/30 bg-surface-variant/20 p-4 space-y-3.5">
    <div class="flex items-center justify-between gap-2">
      <div class="flex items-center gap-2 min-w-0">
        <span class="text-xs font-semibold text-text-main">
          {{ selectedRemoteProject ? 'Synchronisation konfigurieren' : 'Repository auswählen' }}
        </span>
        <span
          v-if="connections.length === 1"
          class="text-[10px] px-1.5 py-0.5 rounded-md bg-surface-variant text-text-muted border border-border/60 truncate"
        >
          {{ connections[0].name }}
        </span>
      </div>
      <button
        type="button"
        class="p-1 rounded-lg text-text-muted hover:text-text-main hover:bg-surface-hover transition cursor-pointer"
        aria-label="Schließen"
        @click="emit('cancel')"
      >
        <X class="w-3.5 h-3.5" />
      </button>
    </div>

    <!-- Step 1: Search & pick repository -->
    <template v-if="!selectedRemoteProject">
      <div class="flex flex-col sm:flex-row gap-2">
        <AppSelect
          v-if="connections.length > 1"
          v-model="selectedConnectionId"
          size="sm"
          class="sm:w-44 shrink-0"
          :options="connections.map((c) => ({ value: c.id, label: c.name }))"
          @update:model-value="handleConnectionChange"
        />

        <div class="relative flex-1">
          <Search class="w-3.5 h-3.5 text-text-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            v-model="searchQuery"
            type="text"
            placeholder="Repository suchen..."
            class="input-text pl-8 pr-8 text-xs w-full"
            @input="emit('scheduleSearch')"
            @keydown.enter.prevent="emit('search')"
          >
          <button
            v-if="searchQuery"
            type="button"
            class="absolute right-2 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-main cursor-pointer"
            @click="clearSearch"
          >
            <X class="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div
        v-if="searchError"
        class="flex items-start gap-2 p-2.5 rounded-lg bg-danger/10 border border-danger/30 text-danger text-xs"
      >
        <AlertCircle class="w-4 h-4 shrink-0 mt-0.5" />
        <span>{{ searchError }}</span>
      </div>

      <RemoteGitLabProjectList
        :searching="searchingRemote"
        :projects="remoteProjects"
        :has-searched="hasSearched"
        :selected-project="selectedRemoteProject"
        :is-already-linked="isAlreadyLinked"
        @select="selectedRemoteProject = $event"
      />
    </template>

    <!-- Step 2: Configure options & link -->
    <template v-else>
      <div class="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-primary/10 border border-primary/25">
        <div class="flex items-center gap-2 min-w-0">
          <GitBranch class="w-3.5 h-3.5 text-primary shrink-0" />
          <span class="text-xs font-semibold text-text-main truncate">
            {{ selectedRemoteProject.path_with_namespace }}
          </span>
        </div>
        <button
          type="button"
          class="text-[11px] font-medium text-primary hover:underline shrink-0 cursor-pointer"
          @click="selectedRemoteProject = null"
        >
          Ändern
        </button>
      </div>

      <GitLabRepoLinkOptions
        v-model:default-activity-id="newDefaultActivityId"
        v-model:sync-scope="newSyncScope"
        v-model:label-filter="newLabelFilter"
        v-model:exclude-label-filter="newExcludeLabelFilter"
        v-model:sync-merge-requests="newSyncMergeRequests"
        v-model:mr-sync-scope="newMrSyncScope"
        :activities="activities"
        :collapse-advanced="true"
      />

      <div
        v-if="linkFeedback && linkFeedback.type === 'error'"
        class="flex items-start gap-2 p-2.5 rounded-lg bg-danger/10 border border-danger/30 text-danger text-xs"
      >
        <AlertCircle class="w-4 h-4 shrink-0 mt-0.5" />
        <span>{{ linkFeedback.text }}</span>
      </div>

      <div class="flex items-center justify-end gap-2 pt-1 border-t border-border/50">
        <AppButton
          variant="ghost"
          size="sm"
          :disabled="linking"
          @click="emit('cancel')"
        >
          Abbrechen
        </AppButton>
        <AppButton
          variant="primary"
          size="sm"
          :loading="linking"
          :disabled="!selectedConnectionId"
          @click="emit('linkAndSync')"
        >
          <Link2 class="w-3.5 h-3.5 mr-1.5" />
          Verknüpfen &amp; Synchronisieren
        </AppButton>
      </div>
    </template>
  </section>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { AlertCircle, GitBranch, Link2, Search, X } from 'lucide-vue-next'
import AppButton from '../../../../shared/ui/AppButton.vue'
import AppSelect from '../../../../shared/ui/AppSelect.vue'
import type { Activity } from '../../../activity/api'
import type { GitLabConnectionDto, GitLabRemoteProjectDto } from '../../api'
import type { RepoStatusFeedback } from '../composables/gitLabRepoHelpers'
import GitLabRepoLinkOptions from './GitLabRepoLinkOptions.vue'
import RemoteGitLabProjectList from './RemoteGitLabProjectList.vue'

const selectedConnectionId = defineModel<string>('selectedConnectionId', { required: true })
const searchQuery = defineModel<string>('searchQuery', { required: true })
const selectedRemoteProject = defineModel<GitLabRemoteProjectDto | null>(
  'selectedRemoteProject',
  { required: true }
)
const newDefaultActivityId = defineModel<string>('newDefaultActivityId', { required: true })
const newSyncScope = defineModel<string>('newSyncScope', { required: true })
const newLabelFilter = defineModel<string>('newLabelFilter', { required: true })
const newExcludeLabelFilter = defineModel<string>('newExcludeLabelFilter', { required: true })
const newSyncMergeRequests = defineModel<boolean>('newSyncMergeRequests', { required: true })
const newMrSyncScope = defineModel<string>('newMrSyncScope', { required: true })

const props = defineProps<{
  connections: GitLabConnectionDto[]
  activities: Activity[]
  searchingRemote: boolean
  remoteProjects: GitLabRemoteProjectDto[]
  searchError: string | null
  hasSearched: boolean
  linking: boolean
  linkFeedback: RepoStatusFeedback | null
  isAlreadyLinked: (remote: GitLabRemoteProjectDto) => boolean
}>()

const emit = defineEmits<{
  (e: 'search'): void
  (e: 'scheduleSearch'): void
  (e: 'linkAndSync'): void
  (e: 'cancel'): void
}>()

onMounted(() => {
  if (!props.hasSearched && selectedConnectionId.value) {
    emit('search')
  }
})

const handleConnectionChange = () => {
  selectedRemoteProject.value = null
  emit('search')
}

const clearSearch = () => {
  searchQuery.value = ''
  emit('search')
}
</script>
