<template>
  <div class="space-y-3.5">
    <div class="space-y-1.5">
      <span class="block text-[11px] font-medium text-text-muted">
        Issues synchronisieren
      </span>
      <div class="flex flex-wrap gap-1.5">
        <button
          v-for="opt in ISSUE_SCOPE_OPTIONS"
          :key="opt.value"
          type="button"
          :class="[
            'px-2.5 py-1 rounded-lg text-[11px] font-medium border transition cursor-pointer',
            isSelected(syncScope, opt.value)
              ? 'bg-primary/15 border-primary/40 text-primary'
              : 'bg-surface border-border text-text-muted hover:text-text-main hover:border-border/80',
          ]"
          @click="syncScope = toggleScopeValue(syncScope, opt.value)"
        >
          {{ opt.label }}
        </button>
      </div>
    </div>

    <div class="space-y-2">
      <label class="inline-flex items-center gap-2 text-xs font-medium text-text-main cursor-pointer select-none">
        <input
          v-model="syncMergeRequests"
          type="checkbox"
          class="rounded border-border text-primary focus:ring-primary"
        >
        <GitMerge class="w-3.5 h-3.5 text-purple-500" />
        <span>Merge Requests als Todos synchronisieren</span>
      </label>

      <div
        v-if="syncMergeRequests"
        class="pl-6 space-y-1.5"
      >
        <span class="block text-[11px] font-medium text-text-muted">
          Merge-Request-Filter
        </span>
        <div class="flex flex-wrap gap-1.5">
          <button
            v-for="opt in MR_SCOPE_OPTIONS"
            :key="opt.value"
            type="button"
            :class="[
              'px-2.5 py-1 rounded-lg text-[11px] font-medium border transition cursor-pointer',
              isSelected(mrSyncScope, opt.value)
                ? 'bg-purple-500/15 border-purple-500/40 text-purple-600 dark:text-purple-400'
                : 'bg-surface border-border text-text-muted hover:text-text-main hover:border-border/80',
            ]"
            @click="mrSyncScope = toggleScopeValue(mrSyncScope, opt.value, 'assigned_to_me,reviewer')"
          >
            {{ opt.label }}
          </button>
        </div>
      </div>
    </div>

    <AppSelect
      v-model="defaultActivityId"
      label="Standard-Tätigkeit für neue Todos"
      size="sm"
      class="w-full sm:max-w-xs"
      :options="[
        { value: '', label: 'Keine Standard-Tätigkeit' },
        ...activities.map((a) => ({ value: a.id, label: a.name })),
      ]"
    />

    <div class="pt-0.5">
      <button
        type="button"
        class="inline-flex items-center gap-1.5 text-[11px] font-medium text-text-muted hover:text-text-main transition cursor-pointer"
        @click="showAdvanced = !showAdvanced"
      >
        <ChevronRight
          class="w-3.5 h-3.5 transition-transform"
          :class="{ 'rotate-90': showAdvanced }"
        />
        <span>Erweiterte Filter</span>
        <span
          v-if="hasActiveLabelFilters"
          class="px-1.5 py-0.2 rounded-full bg-primary/15 text-primary text-[10px]"
        >
          aktiv
        </span>
      </button>

      <div
        v-if="showAdvanced"
        class="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2.5 pl-5"
      >
        <AppInput
          v-model="labelFilter"
          label="Nur mit Labels"
          placeholder="z. B. bug, frontend"
        />
        <AppInput
          v-model="excludeLabelFilter"
          label="Labels ausschließen"
          placeholder="z. B. backlog, wontfix"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { ChevronRight, GitMerge } from 'lucide-vue-next'
import AppInput from '../../../../shared/ui/AppInput.vue'
import AppSelect from '../../../../shared/ui/AppSelect.vue'
import type { Activity } from '../../../activity/api'
import {
  ISSUE_SCOPE_OPTIONS,
  MR_SCOPE_OPTIONS,
  parseScopeValues,
  toggleScopeValue,
} from '../composables/gitLabRepoHelpers'

const defaultActivityId = defineModel<string>('defaultActivityId', { required: true })
const syncScope = defineModel<string>('syncScope', { required: true })
const labelFilter = defineModel<string>('labelFilter', { required: true })
const excludeLabelFilter = defineModel<string>('excludeLabelFilter', { required: true })
const syncMergeRequests = defineModel<boolean>('syncMergeRequests', { required: true })
const mrSyncScope = defineModel<string>('mrSyncScope', { required: true })

const props = withDefaults(
  defineProps<{
    activities: Activity[]
    collapseAdvanced?: boolean
  }>(),
  { collapseAdvanced: false }
)

const hasActiveLabelFilters = computed(
  () => Boolean(labelFilter.value.trim() || excludeLabelFilter.value.trim())
)
const showAdvanced = ref(!props.collapseAdvanced || hasActiveLabelFilters.value)

const isSelected = (raw: string, value: string): boolean =>
  parseScopeValues(raw).includes(value)
</script>
