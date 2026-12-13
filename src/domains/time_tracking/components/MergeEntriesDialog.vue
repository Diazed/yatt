<template>
  <base-dialog
    v-model="show"
    max-width="600px"
    title="Einträge zusammenführen"
    confirm-text="Zusammenführen"
    @cancel="close"
    @confirm="save"
  >
    <div class="space-y-5">
      <div class="p-3.5 rounded-xl border border-border/80 bg-surface-variant/30 space-y-1">
        <p class="text-sm text-text-main">
          <strong class="font-semibold text-primary tabular-nums">{{ entries.length }}</strong> Einträge von
          <strong class="font-semibold text-text-main">{{ entries[0]?.activity_name }}</strong> zusammenführen
        </p>
        <p class="text-xs text-text-muted">
          Es gibt {{ gapsCount }} {{ gapsCount === 1 ? 'Lücke' : 'Lücken' }} zwischen diesen Einträgen. Wähle, wie damit verfahren werden soll.
        </p>
      </div>

      <!-- Segmented Tabs -->
      <div class="inline-flex items-center gap-1 p-1 rounded-lg bg-surface-variant/50 border border-border/70">
        <button
          type="button"
          :class="[
            'px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition',
            activeTab === 'global'
              ? 'bg-surface text-text-main shadow-xs border border-border/70'
              : 'text-text-muted hover:text-text-main border border-transparent',
          ]"
          @click="activeTab = 'global'"
        >
          Global
        </button>
        <button
          type="button"
          :class="[
            'px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition',
            activeTab === 'per_gap'
              ? 'bg-surface text-text-main shadow-xs border border-border/70'
              : 'text-text-muted hover:text-text-main border border-transparent',
          ]"
          @click="activeTab = 'per_gap'"
        >
          Pro Lücke
        </button>
      </div>

      <!-- Global Tab -->
      <div
        v-if="activeTab === 'global'"
        class="space-y-3"
      >
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <label
            v-for="option in actionOptions"
            :key="option.value"
            :class="[
              'flex items-center gap-2.5 p-2.5 rounded-lg border cursor-pointer text-xs select-none transition',
              globalAction === option.value
                ? 'border-primary/45 bg-primary/10 text-primary font-semibold'
                : 'border-border/80 bg-surface-variant/30 text-text-main hover:bg-surface-hover',
            ]"
          >
            <input
              v-model="globalAction"
              type="radio"
              :value="option.value"
              class="accent-primary"
            >
            <span>{{ option.title }}</span>
          </label>
        </div>

        <activity-autocomplete
          v-if="globalAction === 'activity'"
          v-model="globalActivityId"
          label="Tätigkeit für alle Lücken auswählen"
        />
      </div>

      <!-- Per Gap Tab -->
      <div
        v-else
        class="space-y-2.5 max-h-80 overflow-y-auto pr-1"
      >
        <template
          v-for="(entry, idx) in reversedEntries"
          :key="entry.id"
        >
          <!-- Activity Info -->
          <div class="flex items-center justify-between gap-2 px-3 py-2 bg-surface-variant/35 rounded-lg border border-border/80 text-xs">
            <span class="font-semibold text-text-main truncate">{{ entry.activity_name }}</span>
            <div class="flex items-center gap-2 shrink-0 font-mono tabular-nums">
              <span class="text-text-muted">
                {{ formatTime(entry.start_time) }} – {{ formatTime(entry.end_time) }}
              </span>
              <span class="px-1.5 py-0.5 rounded bg-surface border border-border/70 text-[11px] font-medium text-text-main">
                {{ formatDuration(getDuration(entry)) }}
              </span>
            </div>
          </div>

          <!-- Gap Controls -->
          <div
            v-if="idx < gapsCount"
            class="p-3 border border-dashed border-border/80 rounded-xl bg-surface/50 space-y-2.5"
          >
            <div class="flex items-center justify-between gap-2 text-xs font-mono tabular-nums">
              <span class="font-medium text-text-muted">
                Lücke · {{ formatTime(reversedEntries[idx + 1].end_time) }} – {{ formatTime(entry.start_time) }}
              </span>
              <span class="px-1.5 py-0.5 rounded bg-surface-variant/70 border border-border/70 text-[11px] font-medium text-text-main">
                {{ formatDuration(getGapDurationObj(gapsCount - 1 - idx)) }}
              </span>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <label
                v-for="option in actionOptions"
                :key="option.value"
                :class="[
                  'flex items-center gap-2 p-2 rounded-lg border cursor-pointer text-xs select-none transition',
                  perGapActions[gapsCount - 1 - idx].action === option.value
                    ? 'border-primary/45 bg-primary/10 text-primary font-semibold'
                    : 'border-border/80 bg-surface-variant/30 text-text-main hover:bg-surface-hover',
                ]"
              >
                <input
                  v-model="perGapActions[gapsCount - 1 - idx].action"
                  type="radio"
                  :value="option.value"
                  class="accent-primary"
                >
                <span>{{ option.title }}</span>
              </label>
            </div>

            <activity-autocomplete
              v-if="perGapActions[gapsCount - 1 - idx].action === 'activity'"
              v-model="perGapActions[gapsCount - 1 - idx].activity_id"
              label="Tätigkeit auswählen"
            />
          </div>
        </template>
      </div>
    </div>
  </base-dialog>
</template>

<script setup lang="ts">
import BaseDialog from '../../../core/components/BaseDialog.vue';
import ActivityAutocomplete from '../../activity/autocomplete/components/ActivityAutocomplete.vue';
import { useMergeEntries } from '../composables/useMergeEntries';

const emit = defineEmits(['updated']);

const {
  show,
  entries,
  activeTab,
  globalAction,
  globalActivityId,
  perGapActions,
  actionOptions,
  gapsCount,
  reversedEntries,
  formatTime,
  formatDuration,
  getDuration,
  getGapDurationObj,
  open,
  close,
  save,
} = useMergeEntries(() => emit('updated'));

defineExpose({ open });
</script>
