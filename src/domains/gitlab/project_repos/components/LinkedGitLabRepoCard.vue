<template>
  <div
    class="rounded-xl border transition-colors"
    :class="expanded ? 'border-primary/40 bg-surface' : 'border-border bg-surface-variant/20 hover:border-border/90'"
  >
    <div class="p-3 flex items-center justify-between gap-3">
      <div class="flex items-start gap-2.5 min-w-0">
        <div class="mt-0.5 w-7 h-7 rounded-lg bg-orange-500/10 text-orange-500 flex items-center justify-center shrink-0">
          <GitBranch class="w-3.5 h-3.5" />
        </div>
        <div class="min-w-0 space-y-1">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="text-xs font-semibold text-text-main truncate">
              {{ repo.path_with_namespace }}
            </span>
            <span
              v-if="showConnection"
              class="text-[10px] px-1.5 py-0.5 rounded-md bg-surface-variant text-text-muted border border-border/60"
            >
              {{ repo.connection_name }}
            </span>
          </div>

          <div class="flex items-center gap-1.5 flex-wrap text-[11px] text-text-muted">
            <span class="px-1.5 py-0.5 rounded-md bg-surface-variant/80 text-text-main/80">
              {{ scopeSummary }}
            </span>
            <span
              v-if="repo.sync_merge_requests"
              class="px-1.5 py-0.5 rounded-md bg-purple-500/10 text-purple-600 dark:text-purple-400"
            >
              + MRs
            </span>
            <span
              v-if="activityName"
              class="px-1.5 py-0.5 rounded-md bg-surface-variant/80 text-text-muted"
            >
              {{ activityName }}
            </span>
            <span
              v-if="hasLabelFilters"
              class="px-1.5 py-0.5 rounded-md bg-primary/10 text-primary"
            >
              Label-Filter
            </span>
            <AppTooltip :text="fullSyncDate">
              <span class="text-[11px] text-text-muted/80">
                · {{ relativeSyncDate }}
              </span>
            </AppTooltip>
          </div>
        </div>
      </div>

      <div class="flex items-center gap-1 shrink-0">
        <AppTooltip text="Jetzt synchronisieren">
          <AppButton
            variant="ghost"
            size="icon"
            aria-label="Jetzt synchronisieren"
            :disabled="syncing || unlinking"
            @click="emit('sync')"
          >
            <RefreshCw
              class="w-3.5 h-3.5"
              :class="{ 'animate-spin text-primary': syncing }"
            />
          </AppButton>
        </AppTooltip>

        <AppTooltip text="Filter &amp; Einstellungen">
          <button
            type="button"
            class="relative p-1.5 rounded-lg transition cursor-pointer"
            :class="
              expanded
                ? 'bg-primary/15 text-primary'
                : 'text-text-muted hover:text-text-main hover:bg-surface-hover'
            "
            @click="expanded = !expanded"
          >
            <SlidersHorizontal class="w-3.5 h-3.5" />
            <span
              v-if="isDirty"
              class="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-primary"
            />
          </button>
        </AppTooltip>

        <AppTooltip text="Verknüpfung trennen">
          <AppButton
            variant="ghost"
            size="icon"
            aria-label="Verknüpfung trennen"
            class="text-text-muted hover:text-danger hover:bg-danger/10"
            :loading="unlinking"
            :disabled="syncing"
            @click="emit('unlink')"
          >
            <Trash2 class="w-3.5 h-3.5" />
          </AppButton>
        </AppTooltip>
      </div>
    </div>

    <div
      v-if="feedback"
      class="px-3 pb-2.5 text-[11px] font-medium"
      :class="feedback.type === 'success' ? 'text-success' : 'text-danger'"
    >
      {{ feedback.text }}
    </div>

    <div
      v-if="expanded && draft"
      class="px-3.5 pb-3.5 pt-3 border-t border-border/70 bg-surface-variant/15 rounded-b-xl space-y-3"
    >
      <GitLabRepoLinkOptions
        v-model:default-activity-id="defaultActivityId"
        v-model:sync-scope="syncScope"
        v-model:label-filter="labelFilter"
        v-model:exclude-label-filter="excludeLabelFilter"
        v-model:sync-merge-requests="syncMergeRequests"
        v-model:mr-sync-scope="mrSyncScope"
        :activities="activities"
        :collapse-advanced="true"
      />

      <div class="flex items-center justify-end gap-2 pt-1 border-t border-border/50">
        <AppButton
          v-if="isDirty"
          variant="ghost"
          size="sm"
          :disabled="saving"
          @click="emit('reset')"
        >
          Zurücksetzen
        </AppButton>
        <AppButton
          variant="primary"
          size="sm"
          :disabled="!isDirty"
          :loading="saving"
          @click="emit('save')"
        >
          Speichern
        </AppButton>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { GitBranch, RefreshCw, SlidersHorizontal, Trash2 } from 'lucide-vue-next'
import AppButton from '../../../../shared/ui/AppButton.vue'
import AppTooltip from '../../../../shared/ui/AppTooltip.vue'
import type { Activity } from '../../../activity/api'
import type { GitLabRepoDto } from '../../api'
import {
  formatFullSyncDate,
  formatRelativeSyncDate,
  formatScopeSummary,
  type RepoDraft,
  type RepoStatusFeedback,
} from '../composables/gitLabRepoHelpers'
import GitLabRepoLinkOptions from './GitLabRepoLinkOptions.vue'

const props = defineProps<{
  repo: GitLabRepoDto
  draft?: RepoDraft
  activities: Activity[]
  showConnection: boolean
  isDirty: boolean
  saving: boolean
  syncing: boolean
  unlinking: boolean
  feedback?: RepoStatusFeedback
}>()

const emit = defineEmits<{
  (e: 'update:draft', value: RepoDraft): void
  (e: 'save'): void
  (e: 'reset'): void
  (e: 'sync'): void
  (e: 'unlink'): void
}>()

const expanded = ref(false)

const fieldModel = <K extends keyof RepoDraft>(key: K, fallback: RepoDraft[K]) =>
  computed({
    get: () => props.draft?.[key] ?? fallback,
    set: (val: RepoDraft[K]) => {
      if (props.draft) emit('update:draft', { ...props.draft, [key]: val })
    },
  })

const defaultActivityId = fieldModel('defaultActivityId', '')
const syncScope = fieldModel('syncScope', 'assigned_to_me')
const labelFilter = fieldModel('labelFilter', '')
const excludeLabelFilter = fieldModel('excludeLabelFilter', '')
const syncMergeRequests = fieldModel('syncMergeRequests', false)
const mrSyncScope = fieldModel('mrSyncScope', 'assigned_to_me,reviewer')

const scopeSummary = computed(() => formatScopeSummary(props.repo.sync_scope))
const hasLabelFilters = computed(() => Boolean(props.repo.label_filter || props.repo.exclude_label_filter))
const activityName = computed(() => props.activities.find((a) => a.id === props.repo.default_activity_id)?.name ?? '')
const relativeSyncDate = computed(() => formatRelativeSyncDate(props.repo.last_synced_at))
const fullSyncDate = computed(() => formatFullSyncDate(props.repo.last_synced_at))
</script>
