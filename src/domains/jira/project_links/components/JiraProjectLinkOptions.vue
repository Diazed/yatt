<template>
  <div class="space-y-3.5">
    <div class="space-y-1.5">
      <span class="block text-[11px] font-medium text-text-muted">
        Tickets synchronisieren
      </span>
      <div class="flex flex-wrap gap-1.5">
        <button
          v-for="opt in JIRA_SCOPE_OPTIONS"
          :key="opt.value"
          type="button"
          :class="[
            'px-2.5 py-1 rounded-lg text-[11px] font-medium border transition cursor-pointer',
            parseJiraScopes(syncScope).includes(opt.value)
              ? 'bg-blue-500/15 border-blue-500/40 text-blue-600 dark:text-blue-400'
              : 'bg-surface border-border text-text-muted hover:text-text-main hover:border-border/80',
          ]"
          @click="syncScope = toggleJiraScope(syncScope, opt.value)"
        >
          {{ opt.label }}
        </button>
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
        <span>Erweiterter JQL-Filter</span>
        <span
          v-if="hasJqlFilter"
          class="px-1.5 py-0.2 rounded-full bg-blue-500/15 text-blue-600 dark:text-blue-400 text-[10px]"
        >
          aktiv
        </span>
      </button>

      <div
        v-if="showAdvanced"
        class="mt-2.5 pl-5"
      >
        <AppInput
          v-model="jqlFilter"
          label="Zusätzlicher JQL-Filter"
          placeholder="labels = backend AND priority != Low"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { ChevronRight } from 'lucide-vue-next'
import AppInput from '../../../../shared/ui/AppInput.vue'
import AppSelect from '../../../../shared/ui/AppSelect.vue'
import type { Activity } from '../../../activity/api'
import {
  JIRA_SCOPE_OPTIONS,
  parseJiraScopes,
  toggleJiraScope,
} from '../composables/jiraProjectHelpers'

const defaultActivityId = defineModel<string>('defaultActivityId', { required: true })
const syncScope = defineModel<string>('syncScope', { required: true })
const jqlFilter = defineModel<string>('jqlFilter', { required: true })

const props = withDefaults(
  defineProps<{
    activities: Activity[]
    collapseAdvanced?: boolean
  }>(),
  { collapseAdvanced: false }
)

const hasJqlFilter = computed(() => Boolean(jqlFilter.value.trim()))
const showAdvanced = ref(!props.collapseAdvanced || hasJqlFilter.value)
</script>
