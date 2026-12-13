<template>
  <div class="pt-3 border-t border-border/60 space-y-2.5">
    <div class="space-y-1">
      <label class="block text-xs font-medium text-text-muted select-none">
        Zeitschätzung
      </label>
      <input
        v-model="estimateInput"
        type="text"
        placeholder="z. B. 2h 30m"
        class="input-text w-full text-xs py-1.5 px-2.5"
      >
    </div>

    <div
      v-if="trackedSeconds > 0 || parsedEstimate"
      class="space-y-1.5"
    >
      <div class="flex items-center justify-between text-[11px] font-mono">
        <span class="text-text-muted">Erfasst</span>
        <span :class="isOverEstimate ? 'text-danger font-semibold' : 'text-text-main'">
          {{ trackedLabel }}
          <template v-if="parsedEstimate"> / {{ formatEstimateDuration(parsedEstimate) }}</template>
        </span>
      </div>

      <div
        v-if="parsedEstimate"
        class="h-1.5 rounded-full bg-surface-variant overflow-hidden"
      >
        <div
          class="h-full rounded-full transition-all duration-200"
          :class="isOverEstimate ? 'bg-danger' : 'bg-primary'"
          :style="{ width: `${progressPercent}%` }"
        />
      </div>
    </div>

    <div
      v-if="isExternal && bidiConfig.syncWorklog && trackedSeconds >= 60"
      class="pt-1 space-y-1.5"
    >
      <AppButton
        v-if="unloggedSeconds >= 60"
        variant="secondary"
        size="sm"
        class="w-full justify-center"
        :loading="loggingWorklog"
        @click="handleLogWorklog"
      >
        <Upload class="w-3.5 h-3.5 mr-1.5" />
        +{{ unloggedLabel }} ans Ticket buchen
      </AppButton>
      <div
        v-else
        class="flex items-center gap-1.5 text-[11px] text-success font-medium"
      >
        <CheckCircle2 class="w-3.5 h-3.5 shrink-0" />
        <span>Zeit mit Ticket synchronisiert</span>
      </div>
      <p
        v-if="worklogFeedback"
        :class="['text-[11px]', worklogFeedback.ok ? 'text-success' : 'text-danger']"
      >
        {{ worklogFeedback.text }}
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import * as E from 'fp-ts/Either'
import { CheckCircle2, Upload } from 'lucide-vue-next'
import AppButton from '../../../../shared/ui/AppButton.vue'
import { useBidirectionalSyncSettings } from '../../../setting/composables/useBidirectionalSyncSettings'
import { logExternalWorklog, type TodoDto } from '../../api'
import { EVENT_TODOS_UPDATED, dispatchAppEvents } from '../../board/composables/todoHelpers'
import { formatEstimateDuration, parseEstimateToSeconds } from '../../board/composables/estimateHelpers'
import { isExternalTodo, isJiraTodo } from '../../board/composables/externalTodoHelpers'

const estimateInput = defineModel<string>('estimateInput', { required: true })

const props = defineProps<{
  todo: TodoDto | null
}>()

const { config: bidiConfig } = useBidirectionalSyncSettings(() =>
  props.todo && isJiraTodo(props.todo) ? 'jira' : 'gitlab'
)
const loggingWorklog = ref(false)
const localLoggedSeconds = ref<number | null>(null)
const worklogFeedback = ref<{ ok: boolean; text: string } | null>(null)

watch(
  () => [props.todo?.id, props.todo?.external_logged_seconds] as const,
  () => {
    localLoggedSeconds.value = null
    worklogFeedback.value = null
  }
)

const isExternal = computed(() => Boolean(props.todo && isExternalTodo(props.todo)))
const trackedSeconds = computed(() => props.todo?.tracked_seconds ?? 0)
const effectiveLogged = computed(
  () => localLoggedSeconds.value ?? props.todo?.external_logged_seconds ?? 0
)
const unloggedSeconds = computed(() => Math.max(0, trackedSeconds.value - effectiveLogged.value))
const unloggedLabel = computed(() => formatEstimateDuration(unloggedSeconds.value) || '1m')
const parsedEstimate = computed(() => parseEstimateToSeconds(estimateInput.value))
const trackedLabel = computed(() => formatEstimateDuration(trackedSeconds.value) || '0m')
const isOverEstimate = computed(
  () => Boolean(parsedEstimate.value && trackedSeconds.value > parsedEstimate.value)
)
const progressPercent = computed(() => {
  if (!parsedEstimate.value) return 0
  return Math.min(100, Math.round((trackedSeconds.value / parsedEstimate.value) * 100))
})

const handleLogWorklog = async () => {
  if (!props.todo || unloggedSeconds.value < 60 || loggingWorklog.value) return
  loggingWorklog.value = true
  worklogFeedback.value = null
  const res = await logExternalWorklog(props.todo.id, unloggedSeconds.value)()
  loggingWorklog.value = false
  if (E.isRight(res)) {
    localLoggedSeconds.value = res.right.external_logged_seconds
    worklogFeedback.value = { ok: true, text: 'Zeit gebucht und synchronisiert.' }
    dispatchAppEvents([EVENT_TODOS_UPDATED])
  } else {
    worklogFeedback.value = { ok: false, text: res.left.code }
  }
}
</script>
