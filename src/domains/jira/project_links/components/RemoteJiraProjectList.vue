<template>
  <div
    v-if="searching"
    class="py-4 text-center text-xs text-text-muted"
  >
    Suche Jira-Projekte...
  </div>

  <div
    v-else-if="projects.length > 0"
    class="max-h-48 overflow-y-auto rounded-xl border border-border bg-surface divide-y divide-border/60"
  >
    <button
      v-for="remote in projects"
      :key="remote.key"
      type="button"
      :disabled="isAlreadyLinked(remote)"
      class="w-full px-3 py-2 text-left text-xs flex items-center justify-between gap-2 transition cursor-pointer hover:bg-surface-hover disabled:opacity-50 disabled:cursor-not-allowed"
      @click="emit('select', remote)"
    >
      <div class="flex items-center gap-2 min-w-0">
        <span class="font-mono text-[11px] font-semibold text-blue-600 dark:text-blue-400 shrink-0">
          {{ remote.key }}
        </span>
        <span class="truncate text-text-main">{{ remote.name }}</span>
      </div>
      <span
        v-if="isAlreadyLinked(remote)"
        class="text-[11px] px-2 py-0.5 rounded-full bg-surface-variant text-text-muted shrink-0"
      >
        Bereits verknüpft
      </span>
      <ChevronRight
        v-else
        class="w-3.5 h-3.5 text-text-muted shrink-0"
      />
    </button>
  </div>

  <div
    v-else-if="hasSearched"
    class="p-3 rounded-lg border border-dashed border-border text-xs text-text-muted text-center"
  >
    Keine passenden Jira-Projekte gefunden.
  </div>
</template>

<script setup lang="ts">
import { ChevronRight } from 'lucide-vue-next'
import type { JiraRemoteProjectDto } from '../../api'

defineProps<{
  searching: boolean
  projects: JiraRemoteProjectDto[]
  hasSearched: boolean
  isAlreadyLinked: (remote: JiraRemoteProjectDto) => boolean
}>()

const emit = defineEmits<{
  (e: 'select', project: JiraRemoteProjectDto): void
}>()
</script>
