<template>
  <aside class="w-full md:w-80 shrink-0 bg-surface-variant/25 border-t md:border-t-0 md:border-l border-border/80 p-5 md:overflow-y-auto space-y-3.5">
    <template v-if="!isEditing && currentTodo">
      <TodoMetaReadOnly
        :todo="currentTodo"
        :statuses="availableStatuses"
        :projects="availableProjects"
        :activities="filteredActivities"
        @change-status="$emit('change-status', $event)"
        @todo-updated="$emit('todo-updated', $event)"
      />
      <TodoTimeTrackingPanel
        :estimate-input="estimateInput"
        :todo="currentTodo"
        readonly
        @update:estimate-input="$emit('update:estimateInput', $event)"
      />
      <div
        v-if="createdLabel"
        class="pt-1 px-1 flex items-center justify-between text-[11px] text-text-muted/65"
      >
        <span>Erstellt</span>
        <span class="font-mono">{{ createdLabel }}</span>
      </div>
    </template>
    <template v-else>
      <TodoMetaFields
        :project-id="projectId"
        :activity-id="activityId"
        :status-id="statusId"
        :priority="priority"
        :due-date="dueDate"
        :projects="availableProjects"
        :activities="filteredActivities"
        :statuses="availableStatuses"
        @update:project-id="$emit('update:projectId', $event)"
        @update:activity-id="$emit('update:activityId', $event)"
        @update:status-id="$emit('update:statusId', $event)"
        @update:priority="$emit('update:priority', $event)"
        @update:due-date="$emit('update:dueDate', $event)"
      />
      <TodoTimeTrackingPanel
        :estimate-input="estimateInput"
        :todo="currentTodo"
        @update:estimate-input="$emit('update:estimateInput', $event)"
      />
      <div class="pt-3 border-t border-border/60">
        <YattTagSelect
          :model-value="tagIds"
          label="Tags"
          @update:model-value="$emit('update:tagIds', $event)"
        />
      </div>
    </template>
  </aside>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import YattTagSelect from '../../../tag/select/components/YattTagSelect.vue'
import TodoMetaFields from './TodoMetaFields.vue'
import TodoMetaReadOnly from './TodoMetaReadOnly.vue'
import TodoTimeTrackingPanel from './TodoTimeTrackingPanel.vue'
import type { TodoDto, TodoPriority, TodoStatus } from '../../api'
import type { Project } from '../../../project/api'
import type { Activity } from '../../../activity/api'

const props = defineProps<{
  isEditing: boolean
  currentTodo: TodoDto | null
  availableStatuses: TodoStatus[]
  availableProjects: Project[]
  filteredActivities: Activity[]
  projectId: string
  activityId: string
  statusId: string
  priority: TodoPriority | ''
  dueDate: string
  estimateInput: string
  tagIds: string[]
}>()

defineEmits<{
  (e: 'update:projectId', v: string): void
  (e: 'update:activityId', v: string): void
  (e: 'update:statusId', v: string): void
  (e: 'update:priority', v: TodoPriority | ''): void
  (e: 'update:dueDate', v: string): void
  (e: 'update:estimateInput', v: string): void
  (e: 'update:tagIds', v: string[]): void
  (e: 'change-status', statusId: string): void
  (e: 'todo-updated', todo: TodoDto): void
}>()

const createdLabel = computed(() => {
  const raw = props.currentTodo?.created_at
  if (!raw) return ''
  const date = new Date(raw)
  if (Number.isNaN(date.getTime())) return raw.slice(0, 10)
  return new Intl.DateTimeFormat('de-DE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date)
})
</script>
