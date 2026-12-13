<template>
  <TodoDetailDialog
    v-model="previewOpen"
    :todo="previewTodo"
    @saved="handleTodoUpdated"
    @deleted="handleTodoUpdated"
  />

  <ExternalCompleteDialog
    v-model="completeDialogOpen"
    :todo="completeDialogTodo"
    @completed="handleExternalCompleted"
  />

  <TodoActivityPickerDialog
    v-model="pickerOpen"
    :todo="pickerTodo"
    @started="handlePickerStarted"
  />

  <BaseDialog
    v-model="worklogPromptOpen"
    title="Zeit ans Ticket buchen"
    max-width="440px"
  >
    <div
      v-if="worklogTodo"
      class="space-y-3"
    >
      <p class="text-xs text-text-muted leading-relaxed">
        Du hast den Tracker für dieses Ticket beendet. Möchtest du die ungebuchte Zeit jetzt direkt ans Ticket übertragen?
      </p>
      <div class="p-3 rounded-xl bg-surface-variant/35 border border-border space-y-1">
        <div class="flex items-center justify-between gap-2 text-xs">
          <span class="font-mono font-semibold px-1.5 py-0.5 rounded bg-primary/15 text-primary">
            {{ getExternalKey(worklogTodo) }}
          </span>
          <span class="font-mono font-semibold text-text-main">
            +{{ formatEstimateDuration(worklogSeconds) }}
          </span>
        </div>
        <p class="text-sm font-medium text-text-main break-words">
          {{ worklogTodo.title }}
        </p>
      </div>
      <p
        v-if="worklogError"
        class="text-xs text-danger"
      >
        {{ worklogError }}
      </p>
    </div>

    <template #actions>
      <AppButton
        variant="ghost"
        size="sm"
        :disabled="booking"
        @click="worklogPromptOpen = false"
      >
        Später
      </AppButton>
      <AppButton
        variant="primary"
        size="sm"
        :loading="booking"
        @click="confirmBookWorklog"
      >
        <Upload class="w-3.5 h-3.5 mr-1.5" />
        Zeit buchen
      </AppButton>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import * as E from 'fp-ts/Either'
import { Upload } from 'lucide-vue-next'
import BaseDialog from '../../../core/components/BaseDialog.vue'
import AppButton from '../../../shared/ui/AppButton.vue'
import { loadBidirectionalSyncSnapshot } from '../../setting/composables/useBidirectionalSyncSettings'
import { getTodo, getTodoStatuses, moveTodo, type TodoDto } from '../api'
import { useFeedbackSounds } from '../../setting/composables/useFeedbackSounds'
import { formatEstimateDuration } from '../board/composables/estimateHelpers'
import { getExternalKey, isExternalTodo, isJiraTodo, isOpenExternally } from '../board/composables/externalTodoHelpers'
import {
  EVENT_TIMER_STARTED,
  EVENT_TIMER_UPDATED,
  EVENT_TODOS_UPDATED,
  dispatchAppEvents,
} from '../board/composables/todoHelpers'
import { useActiveTodoWorklogSync } from '../composables/useActiveTodoWorklogSync'
import TodoDetailDialog from '../detail_dialog/components/TodoDetailDialog.vue'
import TodoActivityPickerDialog from '../activity_picker/components/TodoActivityPickerDialog.vue'
import ExternalCompleteDialog from './ExternalCompleteDialog.vue'

const previewOpen = ref(false)
const previewTodo = ref<TodoDto | null>(null)
const completeDialogOpen = ref(false)
const completeDialogTodo = ref<TodoDto | null>(null)
const pickerOpen = ref(false)
const pickerTodo = ref<TodoDto | null>(null)
const { playTodoComplete, playTimerStart } = useFeedbackSounds()

const {
  worklogPromptOpen,
  worklogTodo,
  worklogSeconds,
  worklogError,
  booking,
  confirmBookWorklog,
} = useActiveTodoWorklogSync()

const handleTodoUpdated = () => {
  dispatchAppEvents([EVENT_TODOS_UPDATED])
}

const openTodoById = async (event: Event) => {
  const todoId = (event as CustomEvent<string>).detail
  if (!todoId) return
  const res = await getTodo(todoId)()
  if (E.isRight(res)) {
    previewTodo.value = res.right
    previewOpen.value = true
  }
}

const completeTodoById = async (event: Event) => {
  const todoId = (event as CustomEvent<string>).detail
  if (!todoId) return
  const todoRes = await getTodo(todoId)()
  if (E.isLeft(todoRes)) return
  const todo = todoRes.right
  if (todo.status_system_role === 'done') return

  if (isExternalTodo(todo) && isOpenExternally(todo)) {
    const bidi = await loadBidirectionalSyncSnapshot(isJiraTodo(todo) ? 'jira' : 'gitlab')
    if (bidi.closeOnComplete) {
      completeDialogTodo.value = todo
      completeDialogOpen.value = true
      return
    }
  }

  const statusesRes = await getTodoStatuses()()
  if (E.isLeft(statusesRes)) return
  const doneStatus = statusesRes.right.find((s) => s.system_role === 'done')
  if (!doneStatus) return

  const moveRes = await moveTodo(todo.id, doneStatus.id, 0)()
  if (E.isRight(moveRes)) {
    playTodoComplete()
    dispatchAppEvents([EVENT_TIMER_STARTED, EVENT_TIMER_UPDATED, EVENT_TODOS_UPDATED])
  }
}

const handleExternalCompleted = () => {
  playTodoComplete()
  dispatchAppEvents([EVENT_TIMER_STARTED, EVENT_TIMER_UPDATED, EVENT_TODOS_UPDATED])
}

const openCreateTodo = () => {
  previewTodo.value = null
  previewOpen.value = true
}

const openActivityPicker = (event: Event) => {
  const todo = (event as CustomEvent<TodoDto>).detail
  if (!todo) return
  pickerTodo.value = todo
  pickerOpen.value = true
}

const handlePickerStarted = () => {
  playTimerStart()
}

onMounted(() => {
  window.addEventListener('open-todo-by-id', openTodoById)
  window.addEventListener('complete-todo-by-id', completeTodoById)
  window.addEventListener('open-create-todo', openCreateTodo)
  window.addEventListener('start-todo-activity-picker', openActivityPicker)
})

onUnmounted(() => {
  window.removeEventListener('open-todo-by-id', openTodoById)
  window.removeEventListener('complete-todo-by-id', completeTodoById)
  window.removeEventListener('open-create-todo', openCreateTodo)
  window.removeEventListener('start-todo-activity-picker', openActivityPicker)
})
</script>
