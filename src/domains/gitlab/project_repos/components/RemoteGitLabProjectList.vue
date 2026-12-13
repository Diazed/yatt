<template>
  <div
    v-if="searching"
    class="py-3 text-center text-xs text-text-muted"
  >
    Suche Repositories auf GitLab...
  </div>

  <div
    v-else-if="projects.length > 0"
    class="max-h-48 overflow-y-auto rounded-xl border border-border bg-surface divide-y divide-border/60"
  >
    <button
      v-for="remote in projects"
      :key="remote.id"
      type="button"
      :disabled="isAlreadyLinked(remote)"
      class="w-full px-3 py-2 text-left text-xs flex items-center justify-between gap-2 transition cursor-pointer hover:bg-surface-hover text-text-main disabled:opacity-50 disabled:cursor-not-allowed"
      @click="emit('select', remote)"
    >
      <div class="min-w-0">
        <div class="font-medium truncate">
          {{ remote.path_with_namespace }}
        </div>
        <div class="text-[11px] text-text-muted truncate">
          {{ remote.name }}
        </div>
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
    Keine passenden Repositories gefunden.
  </div>
</template>

<script setup lang="ts">
import { ChevronRight } from 'lucide-vue-next'
import type { GitLabRemoteProjectDto } from '../../api'

defineProps<{
  searching: boolean
  projects: GitLabRemoteProjectDto[]
  hasSearched: boolean
  selectedProject?: GitLabRemoteProjectDto | null
  isAlreadyLinked: (remote: GitLabRemoteProjectDto) => boolean
}>()

const emit = defineEmits<{
  (e: 'select', project: GitLabRemoteProjectDto): void
}>()
</script>
