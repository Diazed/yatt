<template>
  <DialogRoot
    :open="modelValue"
    @update:open="$emit('update:modelValue', $event)"
  >
    <DialogPortal>
      <DialogOverlay class="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs transition-opacity" />
      <DialogContent
        :class="[
          'fixed left-1/2 top-1/2 z-50 w-[94vw] max-h-[86vh] -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-surface border border-border shadow-2xl overflow-hidden flex flex-col focus:outline-none',
          editedItem.id ? 'max-w-2xl' : 'max-w-lg',
        ]"
        @keydown.ctrl.enter.prevent="activeTab === 'general' && $emit('save')"
      >
        <!-- Header -->
        <div class="px-5 py-3 border-b border-border/80 flex items-center justify-between gap-3 shrink-0 bg-surface-variant/20">
          <div class="flex items-center gap-2 min-w-0">
            <DialogTitle class="text-xs font-semibold uppercase tracking-wider text-text-muted truncate">
              {{ editedItem.id ? (editedItem.name || 'Projekt bearbeiten') : 'Neues Projekt' }}
            </DialogTitle>
          </div>
          <DialogClose as-child>
            <button
              type="button"
              class="p-1 rounded-lg text-text-muted hover:text-text-main hover:bg-surface-hover transition cursor-pointer"
              aria-label="Schließen"
            >
              <X class="w-4 h-4" />
            </button>
          </DialogClose>
        </div>

        <!-- Tabs (only when editing an existing project) -->
        <div
          v-if="editedItem.id"
          class="px-5 pt-2.5 border-b border-border/70 flex items-center gap-1 shrink-0 bg-surface-variant/10"
        >
          <button
            v-for="tab in tabs"
            :key="tab.id"
            type="button"
            class="relative px-3 py-2 text-xs font-medium flex items-center gap-1.5 rounded-t-lg transition cursor-pointer"
            :class="
              activeTab === tab.id
                ? 'text-text-main'
                : 'text-text-muted hover:text-text-main'
            "
            @click="activeTab = tab.id"
          >
            <component
              :is="tab.icon"
              class="w-3.5 h-3.5"
              :class="activeTab === tab.id ? tab.activeIconClass : ''"
            />
            <span>{{ tab.label }}</span>
            <span
              v-if="tab.count !== undefined && tab.count > 0"
              class="px-1.5 py-0.2 rounded-full text-[10px] font-semibold bg-surface-variant border border-border text-text-muted"
            >
              {{ tab.count }}
            </span>
            <span
              v-if="activeTab === tab.id"
              class="absolute bottom-0 left-2 right-2 h-0.5 rounded-full bg-primary"
            />
          </button>
        </div>

        <!-- Body -->
        <div class="p-6 overflow-y-auto flex-1">
          <div
            v-if="activeTab === 'general' || !editedItem.id"
            class="space-y-5"
          >
            <input
              v-model="editedItem.name"
              type="text"
              placeholder="Projektname..."
              class="w-full bg-transparent text-lg font-semibold text-text-main placeholder:text-text-muted/50 outline-none"
            >

            <AppIconPicker
              v-model="editedItem.icon"
              label="Icon"
            />
          </div>

          <ProjectGitLabReposSection
            v-else-if="modelValue && activeTab === 'gitlab' && editedItem.id"
            :project-id="editedItem.id"
            @updated="$emit('repos-updated')"
            @navigate-settings="$emit('update:modelValue', false)"
          />

          <ProjectJiraLinksSection
            v-else-if="modelValue && activeTab === 'jira' && editedItem.id"
            :project-id="editedItem.id"
            @updated="$emit('repos-updated')"
            @navigate-settings="$emit('update:modelValue', false)"
          />
        </div>

        <!-- Footer -->
        <div class="px-5 py-3 border-t border-border/80 bg-surface-variant/20 flex items-center justify-end gap-2 shrink-0">
          <template v-if="activeTab === 'general' || !editedItem.id">
            <AppButton
              variant="ghost"
              size="sm"
              @click="$emit('update:modelValue', false)"
            >
              Abbrechen
            </AppButton>
            <AppButton
              variant="primary"
              size="sm"
              :disabled="!editedItem.name?.trim()"
              @click="$emit('save')"
            >
              {{ editedItem.id ? 'Speichern' : 'Erstellen' }}
            </AppButton>
          </template>
          <AppButton
            v-else
            variant="ghost"
            size="sm"
            @click="$emit('update:modelValue', false)"
          >
            Schließen
          </AppButton>
        </div>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { DialogClose, DialogContent, DialogOverlay, DialogPortal, DialogRoot, DialogTitle } from 'reka-ui'
import { Folder, GitBranch, Ticket, X } from 'lucide-vue-next'
import AppButton from '../../../shared/ui/AppButton.vue'
import AppIconPicker from '../../../shared/ui/AppIconPicker.vue'
import ProjectGitLabReposSection from '../../gitlab/project_repos/components/ProjectGitLabReposSection.vue'
import ProjectJiraLinksSection from '../../jira/project_links/components/ProjectJiraLinksSection.vue'
import type { Project } from '../api'

export type ProjectDialogTab = 'general' | 'gitlab' | 'jira'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    initialTab?: ProjectDialogTab
    gitlabCount?: number
    jiraCount?: number
  }>(),
  { initialTab: 'general', gitlabCount: 0, jiraCount: 0 }
)

defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'save'): void
  (e: 'repos-updated'): void
}>()

const editedItem = defineModel<Partial<Project>>('editedItem', { required: true })
const activeTab = ref<ProjectDialogTab>(props.initialTab)

watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      activeTab.value = editedItem.value.id ? props.initialTab : 'general'
    }
  }
)

const tabs = computed(() => [
  { id: 'general' as const, label: 'Allgemein', icon: Folder, activeIconClass: 'text-primary' },
  { id: 'gitlab' as const, label: 'GitLab', icon: GitBranch, count: props.gitlabCount, activeIconClass: 'text-orange-500' },
  { id: 'jira' as const, label: 'Jira', icon: Ticket, count: props.jiraCount, activeIconClass: 'text-blue-500' },
])
</script>
