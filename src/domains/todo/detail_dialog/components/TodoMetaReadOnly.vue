<template>
  <div class="space-y-4 text-xs">
    <div class="space-y-1">
      <span class="block text-[11px] font-medium text-text-muted">Status</span>
      <TodoStatusQuickMenu
        :statuses="statuses"
        :current-status-id="todo.status_id"
        :current-status-name="currentStatus?.name"
        :current-status-color="currentStatus?.color"
        @select="emit('change-status', $event)"
      />
    </div>

    <div
      v-if="todo.priority"
      class="space-y-1"
    >
      <span class="block text-[11px] font-medium text-text-muted">Priorität</span>
      <span
        class="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold"
        :class="priorityClass"
      >
        {{ priorityLabel }}
      </span>
    </div>

    <div
      v-if="project || activity"
      class="space-y-1"
    >
      <span class="block text-[11px] font-medium text-text-muted">Projekt & Aktivität</span>
      <div class="text-text-main space-y-0.5">
        <div
          v-if="project"
          class="font-medium truncate"
        >
          {{ project.name }}
        </div>
        <div
          v-if="activity"
          class="text-text-muted truncate"
        >
          {{ activity.name }}
        </div>
      </div>
    </div>

    <div
      v-if="todo.due_date"
      class="space-y-1"
    >
      <span class="block text-[11px] font-medium text-text-muted">Fälligkeitsdatum</span>
      <div class="flex items-center gap-1.5 text-text-main font-mono">
        <Calendar class="w-3.5 h-3.5 text-text-muted shrink-0" />
        <span>{{ todo.due_date.slice(0, 10) }}</span>
      </div>
    </div>

    <div
      v-if="trackedSeconds > 0 || todo.estimated_seconds"
      class="pt-3 border-t border-border/60 space-y-2"
    >
      <div class="flex items-center justify-between text-[11px] font-mono">
        <span class="text-text-muted">Erfasst</span>
        <span :class="isOverEstimate ? 'text-danger font-semibold' : 'text-text-main'">
          {{ trackedLabel }}
          <template v-if="todo.estimated_seconds">
            / {{ formatEstimateDuration(todo.estimated_seconds) }}
          </template>
        </span>
      </div>
      <div
        v-if="todo.estimated_seconds"
        class="h-1.5 rounded-full bg-surface-variant overflow-hidden"
      >
        <div
          class="h-full rounded-full transition-all duration-200"
          :class="isOverEstimate ? 'bg-danger' : 'bg-primary'"
          :style="{ width: `${progressPercent}%` }"
        />
      </div>

      <div
        v-if="isExternal && bidiConfig.syncWorklog && trackedSeconds >= 60"
        class="pt-1 space-y-1"
      >
        <AppButton
          v-if="unloggedSeconds >= 60"
          variant="secondary"
          size="sm"
          class="w-full"
          :loading="syncing"
          @click="handleSyncWorklog"
        >
          <Clock class="w-3.5 h-3.5 mr-1.5" />
          {{ formatEstimateDuration(unloggedSeconds) }} buchen
        </AppButton>
        <p
          v-else
          class="text-[11px] text-success flex items-center gap-1"
        >
          <Check class="w-3 h-3" />
          Zeit synchronisiert
        </p>
      </div>
    </div>

    <div class="pt-3 border-t border-border/60 space-y-1.5">
      <div class="flex items-center justify-between gap-2">
        <span class="block text-[11px] font-medium text-text-muted">Tags</span>
        <TodoLabelsPopover
          :todo="todo"
          compact
          @updated="emit('todo-updated', $event)"
        />
      </div>
      <div
        v-if="todo.tags.length > 0"
        class="flex flex-wrap gap-1.5"
      >
        <span
          v-for="tag in todo.tags"
          :key="tag.id"
          class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-surface-hover text-text-main border border-border/50"
        >
          {{ tag.name }}
        </span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import * as E from 'fp-ts/Either'
import { Calendar, Check, Clock } from 'lucide-vue-next'
import AppButton from '../../../../shared/ui/AppButton.vue'
import TodoLabelsPopover from '../../components/TodoLabelsPopover.vue'
import TodoStatusQuickMenu from '../../components/TodoStatusQuickMenu.vue'
import { logExternalWorklog, type TodoDto, type TodoPriority, type TodoStatus } from '../../api'
import type { Project } from '../../../project/api'
import type { Activity } from '../../../activity/api'
import { useBidirectionalSyncSettings } from '../../../setting/composables/useBidirectionalSyncSettings'
import { formatEstimateDuration } from '../../board/composables/estimateHelpers'
import { isExternalTodo } from '../../board/composables/externalTodoHelpers'
import { EVENT_TODOS_UPDATED, dispatchAppEvents } from '../../board/composables/todoHelpers'

const props = defineProps<{
  todo: TodoDto
  statuses: TodoStatus[]
  projects: Project[]
  activities: Activity[]
}>()

const emit = defineEmits<{
  (e: 'change-status', statusId: string): void
  (e: 'todo-updated', todo: TodoDto): void
}>()

const currentStatus = computed(() => props.statuses.find((s) => s.id === props.todo.status_id) ?? null)
const project = computed(() => props.projects.find((p) => p.id === props.todo.project_id) ?? null)
const activity = computed(() => props.activities.find((a) => a.id === props.todo.activity_id) ?? null)

const PRIORITY_LABELS: Record<TodoPriority, string> = {
  low: 'Niedrig',
  medium: 'Mittel',
  high: 'Hoch',
  urgent: 'Dringend',
}

const PRIORITY_CLASSES: Record<TodoPriority, string> = {
  low: 'bg-slate-500/15 text-slate-400',
  medium: 'bg-sky-500/15 text-sky-400',
  high: 'bg-amber-500/15 text-amber-400',
  urgent: 'bg-danger/15 text-danger',
}

const priorityLabel = computed(() => (props.todo.priority ? PRIORITY_LABELS[props.todo.priority] : ''))
const priorityClass = computed(() => (props.todo.priority ? PRIORITY_CLASSES[props.todo.priority] : ''))

const trackedSeconds = computed(() => props.todo.tracked_seconds ?? 0)
const trackedLabel = computed(() => formatEstimateDuration(trackedSeconds.value) || '0m')
const isOverEstimate = computed(
  () => !!props.todo.estimated_seconds && trackedSeconds.value > props.todo.estimated_seconds
)
const progressPercent = computed(() => {
  if (!props.todo.estimated_seconds) return 0
  return Math.min(100, Math.round((trackedSeconds.value / props.todo.estimated_seconds) * 100))
})

const { config: bidiConfig } = useBidirectionalSyncSettings(() => 'gitlab')
const isExternal = computed(() => isExternalTodo(props.todo))
const unloggedSeconds = computed(() => Math.max(0, trackedSeconds.value - (props.todo.external_logged_seconds ?? 0)))
const syncing = ref(false)
const handleSyncWorklog = async () => {
  if (unloggedSeconds.value < 60) return
  syncing.value = true
  const res = await logExternalWorklog(props.todo.id, unloggedSeconds.value)()
  syncing.value = false
  if (E.isRight(res)) dispatchAppEvents([EVENT_TODOS_UPDATED])
}
</script>
