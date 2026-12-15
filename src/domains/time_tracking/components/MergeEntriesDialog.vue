<template>
  <AppDialog
    v-model:open="show"
    max-width="xl"
    title="Einträge zusammenführen"
  >
    <template #header-prefix>
      <div class="w-8 h-8 rounded-lg bg-primary/10 border border-primary/25 flex items-center justify-center text-primary">
        <GitMerge class="w-4 h-4" />
      </div>
    </template>

    <div class="space-y-4">
      <!-- Hero Header -->
      <div class="p-3.5 rounded-xl border border-border/80 bg-surface-variant/30 flex items-start gap-3">
        <div class="w-9 h-9 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0 mt-0.5">
          <GitMerge class="w-4 h-4" />
        </div>
        <div class="min-w-0 flex-1 space-y-1">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <p class="text-sm text-text-main">
              <strong class="font-semibold text-primary tabular-nums">{{ entries.length }}</strong> Einträge von
              <strong class="font-semibold text-text-main">{{ entries[0]?.activity_name }}</strong> zusammenführen
            </p>
            <span
              v-if="totalSpanLabel"
              class="px-2 py-0.5 rounded-md bg-surface border border-border/70 text-[11px] font-mono tabular-nums text-text-main"
            >
              {{ totalSpanLabel }}
            </span>
          </div>
          <p class="text-xs text-text-muted">
            Es gibt {{ gapsCount }} {{ gapsCount === 1 ? 'Lücke' : 'Lücken' }} zwischen diesen Einträgen. Wähle, wie damit verfahren werden soll.
          </p>
        </div>
      </div>

      <!-- Segmented Tabs -->
      <div class="inline-flex items-center gap-1 p-1 rounded-xl bg-surface-variant/50 border border-border/70">
        <button
          v-for="tab in tabs"
          :key="tab.id"
          type="button"
          :class="[
            'px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition',
            activeTab === tab.id
              ? 'bg-surface text-text-main shadow-xs border border-border/70'
              : 'text-text-muted hover:text-text-main border border-transparent',
          ]"
          @click="activeTab = tab.id"
        >
          {{ tab.label }}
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
              'flex items-center gap-2.5 p-2.5 rounded-xl border cursor-pointer text-xs select-none transition',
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
            <component
              :is="optionIcon(option.value)"
              class="w-3.5 h-3.5 shrink-0 opacity-80"
            />
            <span>{{ option.title }}</span>
          </label>
        </div>

        <activity-autocomplete
          v-if="globalAction === 'activity'"
          v-model="globalActivityId"
          label="Tätigkeit für alle Lücken auswählen"
        />
      </div>

      <!-- Per Gap Tab (Timeline Rail) -->
      <div
        v-else
        class="relative pl-5 space-y-2.5 max-h-80 overflow-y-auto pr-1"
      >
        <div class="absolute left-2 top-3 bottom-3 w-0.5 bg-border/80 rounded-full" />

        <template
          v-for="(entry, idx) in displayEntries"
          :key="entry.id"
        >
          <div class="relative flex items-center justify-between gap-2 px-3 py-2 bg-surface-variant/35 rounded-xl border border-border/80 text-xs">
            <span class="absolute -left-[15px] w-2.5 h-2.5 rounded-full bg-primary border-2 border-surface" />
            <span class="font-semibold text-text-main truncate">{{ entry.activity_name }}</span>
            <div class="flex items-center gap-2 shrink-0 font-mono tabular-nums">
              <span class="text-text-muted">{{ formatTime(entry.start_time) }} – {{ formatTime(entry.end_time) }}</span>
              <span class="px-1.5 py-0.5 rounded bg-surface border border-border/70 text-[11px] font-medium text-text-main">
                {{ formatDuration(getDuration(entry)) }}
              </span>
            </div>
          </div>

          <div
            v-if="idx < gapsCount"
            class="relative p-3 border border-dashed border-border/80 rounded-xl bg-surface/50 space-y-2.5"
          >
            <span class="absolute -left-[14px] top-4 w-2 h-2 rounded-full bg-amber-500/80 border border-surface" />
            <div class="flex items-center justify-between gap-2 text-xs font-mono tabular-nums">
              <span class="font-medium text-text-muted">
                Lücke · {{ formatTime(isAsc ? entry.end_time : displayEntries[idx + 1].end_time) }} – {{ formatTime(isAsc ? displayEntries[idx + 1].start_time : entry.start_time) }}
              </span>
              <span class="px-1.5 py-0.5 rounded bg-surface-variant/70 border border-border/70 text-[11px] font-medium text-text-main">
                {{ formatDuration(getGapDurationObj(isAsc ? idx : gapsCount - 1 - idx)) }}
              </span>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <label
                v-for="option in actionOptions"
                :key="option.value"
                :class="[
                  'flex items-center gap-2 p-2 rounded-lg border cursor-pointer text-xs select-none transition',
                  perGapActions[isAsc ? idx : gapsCount - 1 - idx].action === option.value
                    ? 'border-primary/45 bg-primary/10 text-primary font-semibold'
                    : 'border-border/80 bg-surface-variant/30 text-text-main hover:bg-surface-hover',
                ]"
              >
                <input
                  v-model="perGapActions[isAsc ? idx : gapsCount - 1 - idx].action"
                  type="radio"
                  :value="option.value"
                  class="accent-primary"
                >
                <component
                  :is="optionIcon(option.value)"
                  class="w-3.5 h-3.5 shrink-0 opacity-80"
                />
                <span>{{ option.title }}</span>
              </label>
            </div>

            <activity-autocomplete
              v-if="perGapActions[isAsc ? idx : gapsCount - 1 - idx].action === 'activity'"
              v-model="perGapActions[isAsc ? idx : gapsCount - 1 - idx].activity_id"
              label="Tätigkeit auswählen"
            />
          </div>
        </template>
      </div>
    </div>

    <template #footer>
      <AppButton
        variant="ghost"
        size="sm"
        @click="close"
      >
        Abbrechen
      </AppButton>
      <AppButton
        variant="primary"
        size="sm"
        @click="save"
      >
        Zusammenführen
      </AppButton>
    </template>
  </AppDialog>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { Briefcase, Coffee, GitMerge, PauseCircle, PlusCircle } from 'lucide-vue-next'
import AppDialog from '../../../shared/ui/AppDialog.vue'
import AppButton from '../../../shared/ui/AppButton.vue'
import ActivityAutocomplete from '../../activity/autocomplete/components/ActivityAutocomplete.vue'
import { useMergeEntries } from '../composables/useMergeEntries'

const emit = defineEmits(['updated'])
const tabs = [{ id: 'global', label: 'Global' }, { id: 'per_gap', label: 'Pro Lücke' }] as const

const optionIcon = (val: string) => {
  if (val === 'activity') return PlusCircle
  if (val === 'pause') return Coffee
  if (val === 'leave') return PauseCircle
  return Briefcase
}

const {
  show, entries, activeTab, globalAction, globalActivityId, perGapActions,
  actionOptions, gapsCount, isAsc, displayEntries, formatTime, formatDuration,
  getDuration, getGapDurationObj, open, close, save,
} = useMergeEntries(() => emit('updated'))

const totalSpanLabel = computed(() => {
  if (entries.value.length === 0) return ''
  const first = entries.value[0]
  const last = entries.value[entries.value.length - 1]
  return `${formatTime(first.start_time)} – ${formatTime(last.end_time)}`
})

defineExpose({ open })
</script>
