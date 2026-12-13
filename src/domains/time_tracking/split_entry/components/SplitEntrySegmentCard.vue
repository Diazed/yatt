<template>
  <div class="card p-3.5 mb-2 border border-border bg-surface">
    <!-- Row 1: Activity and Actions -->
    <div class="flex items-center justify-between gap-3 mb-3">
      <div class="flex-1">
        <activity-autocomplete
          :model-value="segment.activity_id"
          label="Tätigkeit"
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

    <!-- Row 2: Times & Duration -->
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
      <!-- Start Time with snap -->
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

      <!-- End Time with snap -->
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

      <!-- Duration -->
      <div class="flex flex-col gap-1">
        <div class="flex items-center justify-between gap-2">
          <label class="text-xs font-medium text-text-muted">Dauer</label>
          <span class="text-[11px] font-mono tabular-nums text-text-main">
            {{ formatDurationDisplay(segment.durationSeconds, showSeconds) }}
          </span>
        </div>
        <div class="flex items-center gap-1.5">
          <div class="flex items-center gap-1 flex-1">
            <input
              :value="Math.floor(segment.durationSeconds / 60)"
              type="number"
              min="0"
              class="input-text text-xs w-full"
              @input="onMinutesInput(Number(($event.target as HTMLInputElement).value))"
            >
            <span class="text-[11px] text-text-muted">m</span>
          </div>
          <div class="flex items-center gap-1 flex-1">
            <input
              :value="segment.durationSeconds % 60"
              type="number"
              min="0"
              class="input-text text-xs w-full"
              @input="onSecondsInput(Number(($event.target as HTMLInputElement).value))"
            >
            <span class="text-[11px] text-text-muted">s</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Expand button for details -->
    <div class="text-center mt-3 pt-2 border-t border-border/50">
      <button
        type="button"
        class="text-xs text-text-muted hover:text-text-main inline-flex items-center gap-1 cursor-pointer"
        @click="patchSegment({ showDetails: !segment.showDetails })"
      >
        <span>{{ segment.showDetails ? 'Details ausblenden' : 'Pausen & Tags konfigurieren' }}</span>
        <ChevronUp
          v-if="segment.showDetails"
          class="w-3.5 h-3.5"
        />
        <ChevronDown
          v-else
          class="w-3.5 h-3.5"
        />
      </button>
    </div>

    <!-- Expandable Details -->
    <div
      v-show="segment.showDetails"
      class="pt-3 mt-2 border-t border-dashed border-border grid grid-cols-1 sm:grid-cols-2 gap-4"
    >
      <div>
        <yatt-tag-select
          :model-value="segment.tag_ids"
          label="Tags"
          @update:model-value="patchSegment({ tag_ids: $event })"
        />
      </div>

      <SplitSegmentPausesSection
        :pauses="segment.pauses"
        @add-pause="$emit('add-pause')"
        @update:pauses="patchSegment({ pauses: $event })"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { UISegment } from '../composables/useSplitEntry';
import { useSettings } from '../../../setting/composables/useSettings';
import { formatDurationDisplay } from '../../composables/timeDurationHelpers';
import ActivityAutocomplete from '../../../activity/autocomplete/components/ActivityAutocomplete.vue';
import YattTagSelect from '../../../tag/select/components/YattTagSelect.vue';
import SplitSegmentPausesSection from './SplitSegmentPausesSection.vue';
import AppTimePicker from '../../../../shared/ui/AppTimePicker.vue';
import AppTooltip from '../../../../shared/ui/AppTooltip.vue';
import {
  Plus,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
} from 'lucide-vue-next';

const props = defineProps<{
  segment: UISegment;
  isFirst: boolean;
  isLast: boolean;
  canRemove: boolean;
}>();

const emit = defineEmits([
  'update:segment',
  'insert-after',
  'remove',
  'snap-start',
  'snap-end',
  'update-start',
  'update-end',
  'update-duration',
  'add-pause',
]);

const { settings } = useSettings();
const showSeconds = computed(() => settings.value.show_seconds === 'true');

const patchSegment = (partial: Partial<UISegment>) => {
  emit('update:segment', { ...props.segment, ...partial });
};

const onMinutesInput = (mins: number) => {
  const safeMins = Number.isFinite(mins) ? Math.max(0, Math.floor(mins)) : 0;
  patchSegment({ durationSeconds: safeMins * 60 + (props.segment.durationSeconds % 60) });
  emit('update-duration');
};

const onSecondsInput = (secs: number) => {
  const safeSecs = Number.isFinite(secs) ? Math.max(0, Math.floor(secs)) : 0;
  patchSegment({ durationSeconds: Math.floor(props.segment.durationSeconds / 60) * 60 + safeSecs });
  emit('update-duration');
};
</script>
