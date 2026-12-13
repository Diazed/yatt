<template>
  <div
    class="rounded-xl border transition-colors"
    :class="expanded ? 'border-blue-500/40 bg-surface' : 'border-border bg-surface-variant/20 hover:border-border/90'"
  >
    <div class="p-3 flex items-center justify-between gap-3">
      <div class="flex items-start gap-2.5 min-w-0">
        <div class="mt-0.5 px-2 h-7 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 font-mono text-[11px] font-semibold flex items-center justify-center shrink-0">
          {{ jiraProject.jira_project_key }}
        </div>
        <div class="min-w-0 space-y-1">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="text-xs font-semibold text-text-main truncate">
              {{ jiraProject.name }}
            </span>
            <span
              v-if="showConnection"
              class="text-[10px] px-1.5 py-0.5 rounded-md bg-surface-variant text-text-muted border border-border/60"
            >
              {{ jiraProject.connection_name }}
            </span>
          </div>

          <div class="flex items-center gap-1.5 flex-wrap text-[11px] text-text-muted">
            <span class="px-1.5 py-0.5 rounded-md bg-surface-variant/80 text-text-main/80">
              {{ scopeSummary }}
            </span>
            <span
              v-if="activityName"
              class="px-1.5 py-0.5 rounded-md bg-surface-variant/80 text-text-muted"
            >
              {{ activityName }}
            </span>
            <span
              v-if="jiraProject.jql_filter"
              class="px-1.5 py-0.5 rounded-md bg-blue-500/10 text-blue-600 dark:text-blue-400 font-mono"
            >
              JQL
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
              :class="{ 'animate-spin text-blue-500': syncing }"
            />
          </AppButton>
        </AppTooltip>

        <AppTooltip text="Filter &amp; Einstellungen">
          <button
            type="button"
            class="relative p-1.5 rounded-lg transition cursor-pointer"
            :class="
              expanded
                ? 'bg-blue-500/15 text-blue-600 dark:text-blue-400'
                : 'text-text-muted hover:text-text-main hover:bg-surface-hover'
            "
            @click="expanded = !expanded"
          >
            <SlidersHorizontal class="w-3.5 h-3.5" />
            <span
              v-if="isDirty"
              class="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-blue-500"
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
      <JiraProjectLinkOptions
        v-model:default-activity-id="defaultActivityId"
        v-model:sync-scope="syncScope"
        v-model:jql-filter="jqlFilter"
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
import { RefreshCw, SlidersHorizontal, Trash2 } from 'lucide-vue-next'
import AppButton from '../../../../shared/ui/AppButton.vue'
import AppTooltip from '../../../../shared/ui/AppTooltip.vue'
import type { Activity } from '../../../activity/api'
import type { JiraProjectDto } from '../../api'
import {
  formatJiraRelativeSyncDate,
  formatJiraScopeSummary,
  type JiraProjectDraft,
  type JiraStatusFeedback,
} from '../composables/jiraProjectHelpers'
import JiraProjectLinkOptions from './JiraProjectLinkOptions.vue'

const props = defineProps<{
  jiraProject: JiraProjectDto
  draft?: JiraProjectDraft
  activities: Activity[]
  showConnection: boolean
  isDirty: boolean
  saving: boolean
  syncing: boolean
  unlinking: boolean
  feedback?: JiraStatusFeedback
}>()

const emit = defineEmits<{
  (e: 'update:draft', value: JiraProjectDraft): void
  (e: 'save'): void
  (e: 'reset'): void
  (e: 'sync'): void
  (e: 'unlink'): void
}>()

const expanded = ref(false)

const updateField = <K extends keyof JiraProjectDraft>(key: K, value: JiraProjectDraft[K]) => {
  if (!props.draft) return
  emit('update:draft', { ...props.draft, [key]: value })
}

const defaultActivityId = computed({
  get: () => props.draft?.defaultActivityId ?? '',
  set: (val: string) => updateField('defaultActivityId', val),
})
const syncScope = computed({
  get: () => props.draft?.syncScope ?? 'assigned_to_me',
  set: (val: string) => updateField('syncScope', val),
})
const jqlFilter = computed({
  get: () => props.draft?.jqlFilter ?? '',
  set: (val: string) => updateField('jqlFilter', val),
})

const scopeSummary = computed(() => formatJiraScopeSummary(props.jiraProject.sync_scope))
const activityName = computed(
  () => props.activities.find((a) => a.id === props.jiraProject.default_activity_id)?.name ?? ''
)
const relativeSyncDate = computed(() => formatJiraRelativeSyncDate(props.jiraProject.last_synced_at))
const fullSyncDate = computed(() => {
  if (!props.jiraProject.last_synced_at) return 'Noch nie synchronisiert'
  const date = new Date(props.jiraProject.last_synced_at)
  return Number.isNaN(date.getTime()) ? props.jiraProject.last_synced_at : date.toLocaleString('de-DE')
})
</script>
