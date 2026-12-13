<template>
  <DialogRoot
    :open="modelValue"
    @update:open="$emit('update:modelValue', $event)"
  >
    <DialogPortal>
      <DialogOverlay class="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs transition-opacity" />
      <DialogContent
        class="fixed left-1/2 top-1/2 z-50 w-[94vw] max-w-4xl max-h-[86vh] -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-surface border border-border shadow-2xl overflow-hidden flex flex-col focus:outline-none"
        @keydown.ctrl.enter.prevent="handleSave"
      >
        <div class="px-5 py-3 border-b border-border/80 flex items-center justify-between gap-3 shrink-0 bg-surface-variant/20">
          <div class="flex items-center gap-2 min-w-0">
            <DialogTitle class="text-xs font-semibold uppercase tracking-wider text-text-muted">
              {{ isEditMode ? 'Todo' : 'Neues Todo' }}
            </DialogTitle>
            <span
              v-if="currentTodo && getExternalKey(currentTodo)"
              class="font-mono text-xs text-text-muted"
            >· {{ getExternalKey(currentTodo) }}</span>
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

        <div class="flex-1 min-h-0 flex flex-col md:flex-row overflow-y-auto md:overflow-hidden">
          <div class="flex-1 p-6 md:overflow-y-auto space-y-4 min-w-0">
            <TodoGitLabInfoBanner
              v-if="currentTodo && isExternalTodo(currentTodo)"
              :todo="currentTodo"
            />

            <input
              v-model="title"
              type="text"
              placeholder="Was muss erledigt werden?"
              class="w-full bg-transparent text-lg font-semibold text-text-main placeholder:text-text-muted/50 outline-none"
            >

            <CollapsibleSection
              v-model="descExpanded"
              title="Beschreibung"
            >
              <MarkdownEditor
                v-model="description"
                :rows="5"
                placeholder="Beschreibung, Notizen oder Links hinzufügen..."
                @submit="handleSave"
              />
            </CollapsibleSection>

            <CollapsibleSection
              v-model="checklistExpanded"
              title="Checkliste"
              :badge="displayedChecklist.length > 0 ? `${checkedCount}/${displayedChecklist.length}` : undefined"
              class="pt-2 border-t border-border/60"
            >
              <TodoChecklistEditor
                v-model:new-title="newChecklistTitle"
                :items="displayedChecklist"
                :busy="checklistBusy"
                @add="handleAddChecklistItem"
                @toggle="handleToggleChecklistItem"
                @delete="handleDeleteChecklistItem"
              />
            </CollapsibleSection>

            <p
              v-if="errorMessage"
              class="text-xs text-danger"
            >
              {{ errorMessage }}
            </p>

            <TodoExternalCommentsSection
              v-if="modelValue && currentTodo && isExternalTodo(currentTodo)"
              :todo="currentTodo"
            />
          </div>

          <aside class="w-full md:w-72 shrink-0 bg-surface-variant/25 border-t md:border-t-0 md:border-l border-border/80 p-5 md:overflow-y-auto space-y-4">
            <TodoMetaFields
              v-model:project-id="projectId"
              v-model:activity-id="activityId"
              v-model:status-id="statusId"
              v-model:priority="priority"
              v-model:due-date="dueDate"
              :projects="availableProjects"
              :activities="filteredActivities"
              :statuses="availableStatuses"
            />
            <TodoTimeTrackingPanel
              v-model:estimate-input="estimateInput"
              :todo="currentTodo"
            />
            <div class="pt-3 border-t border-border/60">
              <YattTagSelect
                v-model="tagIds"
                label="Tags"
              />
            </div>
          </aside>
        </div>

        <div class="px-5 py-3 border-t border-border/80 bg-surface-variant/20 flex items-center justify-between gap-3 shrink-0">
          <button
            v-if="isEditMode"
            type="button"
            :disabled="saving"
            class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-text-muted hover:text-danger hover:bg-danger/10 transition cursor-pointer disabled:opacity-50"
            @click="confirmDelete"
          >
            <Trash2 class="w-3.5 h-3.5" />
            <span>Löschen</span>
          </button>
          <span v-else />
          <div class="flex items-center gap-2">
            <span
              v-if="savedFeedback"
              class="inline-flex items-center gap-1 text-xs font-medium text-success mr-1"
            >
              <Check class="w-3.5 h-3.5" />
              <span>Gespeichert</span>
            </span>
            <AppButton
              variant="ghost"
              size="sm"
              @click="$emit('update:modelValue', false)"
            >
              {{ isEditMode ? 'Schließen' : 'Abbrechen' }}
            </AppButton>
            <AppButton
              variant="primary"
              size="sm"
              :loading="saving"
              @click="handleSave"
            >
              {{ isEditMode ? 'Speichern' : 'Erstellen' }}
            </AppButton>
          </div>
        </div>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>

  <ConfirmDialog ref="confirmRef" />
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { DialogClose, DialogContent, DialogOverlay, DialogPortal, DialogRoot, DialogTitle } from 'reka-ui';
import { Check, Trash2, X } from 'lucide-vue-next';
import ConfirmDialog from '../../../../core/components/ConfirmDialog.vue';
import YattTagSelect from '../../../tag/select/components/YattTagSelect.vue';
import AppButton from '../../../../shared/ui/AppButton.vue';
import CollapsibleSection from '../../../../shared/ui/CollapsibleSection.vue';
import MarkdownEditor from '../../../../shared/ui/MarkdownEditor.vue';
import TodoGitLabInfoBanner from './TodoGitLabInfoBanner.vue';
import TodoExternalCommentsSection from './TodoExternalCommentsSection.vue';
import TodoMetaFields from './TodoMetaFields.vue';
import TodoTimeTrackingPanel from './TodoTimeTrackingPanel.vue';
import TodoChecklistEditor from './TodoChecklistEditor.vue';
import type { TodoDto, TodoStatus } from '../../api';
import type { Project } from '../../../project/api';
import type { Activity } from '../../../activity/api';
import { getExternalKey, isExternalTodo } from '../../board/composables/externalTodoHelpers';
import { useTodoDetailDialog } from '../composables/useTodoDetailDialog';

const props = defineProps<{
  modelValue: boolean; todo: TodoDto | null; defaultStatusId?: string | null;
  defaultProjectId?: string | null; projects?: Project[]; activities?: Activity[]; statuses?: TodoStatus[];
}>();
const emit = defineEmits<{ (e: 'update:modelValue', value: boolean): void; (e: 'saved'): void; (e: 'deleted'): void }>();

const confirmRef = ref<InstanceType<typeof ConfirmDialog> | null>(null);
const descExpanded = ref(true);
const checklistExpanded = ref(true);

const {
  title, description, projectId, activityId, statusId, priority, dueDate, estimateInput, tagIds,
  newChecklistTitle, displayedChecklist, currentTodo, savedFeedback, availableProjects, availableStatuses,
  filteredActivities, isEditMode, saving, checklistBusy, errorMessage,
  handleAddChecklistItem, handleToggleChecklistItem, handleDeleteChecklistItem, handleSave, handleDelete,
} = useTodoDetailDialog({
  getModelValue: () => props.modelValue, getTodoProp: () => props.todo,
  getDefaultStatusId: () => props.defaultStatusId, getDefaultProjectId: () => props.defaultProjectId,
  getProjectsProp: () => props.projects, getActivitiesProp: () => props.activities,
  getStatusesProp: () => props.statuses, onSaved: () => emit('saved'),
  onDeleted: () => emit('deleted'), onClose: () => emit('update:modelValue', false),
});

const checkedCount = computed(() => displayedChecklist.value.filter((i) => i.is_checked).length);
const confirmDelete = async () => {
  const ok = await confirmRef.value?.open('Möchtest du dieses Todo wirklich unwiderruflich löschen?');
  if (ok) await handleDelete();
};
</script>
