<template>
  <div class="space-y-3.5 text-xs">
    <div class="rounded-xl bg-surface/70 border border-border/60 divide-y divide-border/40">
      <div class="flex items-center justify-between gap-3 px-3.5 py-2.5">
        <span class="inline-flex items-center gap-2 text-[11px] font-medium text-text-muted shrink-0">
          <CircleDot class="w-3.5 h-3.5 text-text-muted/75" />
          Status
        </span>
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
        class="flex items-center justify-between gap-3 px-3.5 py-2.5"
      >
        <span class="inline-flex items-center gap-2 text-[11px] font-medium text-text-muted shrink-0">
          <Flag class="w-3.5 h-3.5 text-text-muted/75" />
          Priorität
        </span>
        <span
          class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border"
          :class="priorityClass"
        >
          <span
            class="w-1.5 h-1.5 rounded-full shrink-0"
            :class="priorityDotClass"
          />
          {{ priorityLabel }}
        </span>
      </div>

      <div
        v-if="todo.due_date"
        class="flex items-center justify-between gap-3 px-3.5 py-2.5"
      >
        <span class="inline-flex items-center gap-2 text-[11px] font-medium text-text-muted shrink-0">
          <Calendar class="w-3.5 h-3.5 text-text-muted/75" />
          Fällig
        </span>
        <span
          class="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-mono font-medium border"
          :class="isOverdue
            ? 'bg-danger/10 text-danger border-danger/30'
            : 'bg-surface-variant/60 text-text-main border-border/60'"
        >
          {{ formattedDueDate }}
        </span>
      </div>
    </div>

    <div
      v-if="project || activity"
      class="rounded-xl bg-surface/70 border border-border/60 p-3.5 space-y-2.5"
    >
      <span class="block text-[10px] font-semibold uppercase tracking-wider text-text-muted/80">
        Zuordnung
      </span>
      <div class="flex items-center gap-2.5 min-w-0">
        <div class="w-8 h-8 rounded-lg bg-primary/10 border border-primary/20 text-primary flex items-center justify-center shrink-0">
          <FolderKanban class="w-4 h-4" />
        </div>
        <div class="min-w-0 flex-1 space-y-0.5">
          <div
            v-if="project"
            class="text-xs font-semibold text-text-main truncate"
          >
            {{ project.name }}
          </div>
          <div
            v-if="activity"
            class="inline-flex items-center gap-1.5 text-[11px] text-text-muted max-w-full"
          >
            <span
              class="w-2 h-2 rounded-full shrink-0"
              :style="{ backgroundColor: activityColor }"
            />
            <span class="truncate">{{ activity.name }}</span>
          </div>
        </div>
      </div>
    </div>

    <div class="rounded-xl bg-surface/70 border border-border/60 p-3.5 space-y-2.5">
      <div class="flex items-center justify-between gap-2">
        <span class="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-text-muted/80">
          <Tag class="w-3 h-3 text-text-muted/75" />
          Tags
        </span>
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
          class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-surface-variant/70 text-text-main border border-border/60"
        >
          <span
            class="w-2 h-2 rounded-full shrink-0"
            :style="{ backgroundColor: tag.color || 'var(--color-text-muted)' }"
          />
          {{ tag.name }}
        </span>
      </div>
      <p
        v-else
        class="text-[11px] text-text-muted/65"
      >
        Keine Tags zugeordnet
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { Calendar, CircleDot, Flag, FolderKanban, Tag } from 'lucide-vue-next'
import TodoLabelsPopover from '../../components/TodoLabelsPopover.vue'
import TodoStatusQuickMenu from '../../components/TodoStatusQuickMenu.vue'
import type { TodoDto, TodoPriority, TodoStatus } from '../../api'
import type { Project } from '../../../project/api'
import type { Activity } from '../../../activity/api'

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
const activityColor = computed(
  () => activity.value?.color ?? props.todo.activity_color ?? 'var(--color-text-muted)'
)

const PRIORITY_LABELS: Record<TodoPriority, string> = {
  low: 'Niedrig',
  medium: 'Mittel',
  high: 'Hoch',
  urgent: 'Dringend',
}

const PRIORITY_CLASSES: Record<TodoPriority, string> = {
  low: 'bg-slate-500/10 text-slate-300 border-slate-500/25',
  medium: 'bg-sky-500/10 text-sky-400 border-sky-500/25',
  high: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
  urgent: 'bg-danger/10 text-danger border-danger/30',
}

const PRIORITY_DOT_CLASSES: Record<TodoPriority, string> = {
  low: 'bg-slate-400',
  medium: 'bg-sky-400',
  high: 'bg-amber-400',
  urgent: 'bg-danger',
}

const priorityLabel = computed(() => (props.todo.priority ? PRIORITY_LABELS[props.todo.priority] : ''))
const priorityClass = computed(() => (props.todo.priority ? PRIORITY_CLASSES[props.todo.priority] : ''))
const priorityDotClass = computed(() => (props.todo.priority ? PRIORITY_DOT_CLASSES[props.todo.priority] : ''))

const formattedDueDate = computed(() => {
  const raw = props.todo.due_date?.slice(0, 10)
  if (!raw) return ''
  const [year, month, day] = raw.split('-')
  return year && month && day ? `${day}.${month}.${year}` : raw
})

const isOverdue = computed(() => {
  const raw = props.todo.due_date?.slice(0, 10)
  if (!raw || props.todo.status_system_role === 'done') return false
  const today = new Date().toISOString().slice(0, 10)
  return raw < today
})
</script>
