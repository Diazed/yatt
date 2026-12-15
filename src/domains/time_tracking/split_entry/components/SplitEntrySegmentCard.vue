<template>
  <div
    class="relative rounded-xl border border-border/80 bg-surface p-3.5 pl-4 shadow-xs transition"
    draggable="true"
    @dragstart="$emit('drag-start')"
    @dragover.prevent
    @drop.prevent="$emit('drop')"
  >
    <span
      class="absolute left-0 top-2 bottom-2 w-1 rounded-r-full"
      :class="stripeClass"
    />
    <!-- Row 1: Drag handle, #N badge, Activity, Actions -->
    <div class="flex items-center justify-between gap-2.5 mb-3">
      <div class="flex items-center gap-2 flex-1 min-w-0">
        <button
          type="button"
          aria-label="Abschnitt verschieben"
          class="p-1 text-text-muted hover:text-text-main cursor-grab active:cursor-grabbing rounded-md hover:bg-surface-variant shrink-0 mt-4"
        >
          <GripVertical class="w-4 h-4" />
        </button>
        <span class="px-1.5 py-0.5 rounded-md bg-surface-variant/80 border border-border/70 text-[11px] font-mono font-semibold text-text-muted shrink-0 mt-4">
          #{{ index + 1 }}
        </span>
        <activity-autocomplete
          :model-value="segment.activity_id"
          label="Tätigkeit"
          class="flex-1 min-w-0"
          @update:model-value="patchSegment({ activity_id: $event })"
        />
      </div>
      <div class="flex items-center gap-1 shrink-0 pt-5">
        <AppTooltip text="Abschnitt danach einfügen">
          <button
            type="button"
            aria-label="Abschnitt danach einfügen"
            class="btn-icon p-1.5 text-primary hover:bg-primary/10 rounded-lg cursor-pointer"
            @click="$emit('insert-after')"
          >
            <Plus class="w-4 h-4" />
          </button>
        </AppTooltip>
        <AppTooltip text="Abschnitt löschen">
          <button
            type="button"
            aria-label="Abschnitt löschen"
            :disabled="!canRemove"
            class="btn-icon p-1.5 text-danger hover:bg-danger/10 rounded-lg cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            @click="$emit('remove')"
          >
            <X class="w-4 h-4" />
          </button>
        </AppTooltip>
      </div>
    </div>
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
      <div class="flex flex-col gap-1">
        <label class="text-xs font-medium text-text-muted">Startzeit</label>
        <div class="flex items-center gap-1">
          <AppTooltip :text="isFirst ? 'An Original-Start andocken' : 'An letzten Block andocken'">
            <button
              type="button"
              class="btn-icon p-2 text-text-muted hover:text-text-main hover:bg-surface-variant rounded-lg cursor-pointer shrink-0"
              @click="$emit('snap-start')"
            >
              <ChevronLeft class="w-4 h-4" />
            </button>
          </AppTooltip>
          <AppTimePicker
            :model-value="segment.start"
            size="sm"
            granularity="second"
            @update:model-value="patchSegment({ start: $event }); $emit('update-start')"
          />
        </div>
      </div>
      <div class="flex flex-col gap-1">
        <label class="text-xs font-medium text-text-muted">Endzeit</label>
        <div class="flex items-center gap-1">
          <AppTimePicker
            :model-value="segment.end"
            size="sm"
            granularity="second"
            @update:model-value="patchSegment({ end: $event }); $emit('update-end')"
          />
          <AppTooltip :text="isLast ? 'An Original-Ende andocken' : 'An nächsten Block andocken'">
            <button
              type="button"
              class="btn-icon p-2 text-text-muted hover:text-text-main hover:bg-surface-variant rounded-lg cursor-pointer shrink-0"
              @click="$emit('snap-end')"
            >
              <ChevronRight class="w-4 h-4" />
            </button>
          </AppTooltip>
        </div>
      </div>
      <div class="flex flex-col gap-1">
        <div class="flex items-center justify-between gap-2">
          <label class="text-xs font-medium text-text-muted">Dauer</label><span class="text-[11px] font-mono tabular-nums text-text-main">{{ formatDurationDisplay(segment.durationSeconds, showSeconds) }}</span>
        </div>
        <div class="flex items-center gap-1.5">
          <div class="flex items-center gap-1 flex-1">
            <input
              :value="Math.floor(segment.durationSeconds / 60)"
              type="number"
              min="0"
              class="input-text text-xs w-full"
              @input="onPartInput('min', Number(($event.target as HTMLInputElement).value))"
            ><span class="text-[11px] text-text-muted">m</span>
          </div>
          <div class="flex items-center gap-1 flex-1">
            <input
              :value="segment.durationSeconds % 60"
              type="number"
              min="0"
              class="input-text text-xs w-full"
              @input="onPartInput('sec', Number(($event.target as HTMLInputElement).value))"
            ><span class="text-[11px] text-text-muted">s</span>
          </div>
        </div>
      </div>
    </div>
    <!-- Expand button -->
    <div class="text-center mt-3 pt-2 border-t border-border/50">
      <button
        type="button"
        class="text-xs text-text-muted hover:text-text-main inline-flex items-center gap-1 cursor-pointer"
        @click="patchSegment({ showDetails: !segment.showDetails })"
      >
        <span>{{ segment.showDetails ? 'Details ausblenden' : 'Pausen, Tags & Verknüpfungen' }}</span>
        <ChevronUp
          v-if="segment.showDetails"
          class="w-3.5 h-3.5"
        /><ChevronDown
          v-else
          class="w-3.5 h-3.5"
        />
      </button>
    </div>
    <div
      v-show="segment.showDetails"
      class="pt-3 mt-2 border-t border-dashed border-border space-y-3"
    >
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <TodoSelect
          :model-value="segment.todo_id"
          label="Todo"
          @update:model-value="patchSegment({ todo_id: $event })"
        />
        <MeetingSelect
          :model-value="segment.meeting_id"
          label="Meeting"
          @update:model-value="patchSegment({ meeting_id: $event })"
        />
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <yatt-tag-select
          :model-value="segment.tag_ids"
          label="Tags"
          @update:model-value="patchSegment({ tag_ids: $event })"
        />
        <SplitSegmentPausesSection
          :pauses="segment.pauses"
          @add-pause="$emit('add-pause')"
          @update:pauses="patchSegment({ pauses: $event })"
        />
      </div>
    </div>
  </div>
</template>
<script setup lang="ts">
import { computed } from 'vue'
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, GripVertical, Plus, X } from 'lucide-vue-next'
import type { UISegment } from '../composables/useSplitEntry'
import { useSettings } from '../../../setting/composables/useSettings'
import { formatDurationDisplay } from '../../composables/timeDurationHelpers'
import ActivityAutocomplete from '../../../activity/autocomplete/components/ActivityAutocomplete.vue'
import YattTagSelect from '../../../tag/select/components/YattTagSelect.vue'
import TodoSelect from '../../../todo/select/components/TodoSelect.vue'
import MeetingSelect from '../../../meeting/select/components/MeetingSelect.vue'
import SplitSegmentPausesSection from './SplitSegmentPausesSection.vue'
import AppTimePicker from '../../../../shared/ui/AppTimePicker.vue'
import AppTooltip from '../../../../shared/ui/AppTooltip.vue'
const props = defineProps<{ segment: UISegment; index: number; isFirst: boolean; isLast: boolean; canRemove: boolean }>()
const emit = defineEmits(['update:segment', 'insert-after', 'remove', 'snap-start', 'snap-end', 'update-start', 'update-end', 'update-duration', 'add-pause', 'drag-start', 'drop'])
const STRIPE_COLORS = ['bg-primary', 'bg-emerald-500', 'bg-amber-500', 'bg-violet-500']
const stripeClass = computed(() => STRIPE_COLORS[props.index % STRIPE_COLORS.length])
const { settings } = useSettings()
const showSeconds = computed(() => settings.value.show_seconds === 'true')
const patchSegment = (partial: Partial<UISegment>) => emit('update:segment', { ...props.segment, ...partial })
const onPartInput = (part: 'min' | 'sec', val: number) => {
  const safe = Number.isFinite(val) ? Math.max(0, Math.floor(val)) : 0
  const mins = part === 'min' ? safe : Math.floor(props.segment.durationSeconds / 60)
  const secs = part === 'sec' ? safe : props.segment.durationSeconds % 60
  patchSegment({ durationSeconds: mins * 60 + secs })
  emit('update-duration')
}
</script>
