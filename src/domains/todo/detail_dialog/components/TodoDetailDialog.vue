<template>
  <DialogRoot
    :open="modelValue"
    @update:open="$emit('update:modelValue', $event)"
  >
    <DialogPortal>
      <DialogOverlay class="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs transition-opacity" />
      <DialogContent
        class="fixed left-1/2 top-1/2 z-50 w-[94vw] max-w-4xl max-h-[86vh] -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-surface border border-border shadow-2xl overflow-hidden flex flex-col focus:outline-none"
        @keydown.ctrl.enter.prevent="isEditing && handleSave()"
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

            <h2
              v-if="!isEditing"
              class="text-lg font-semibold text-text-main break-words"
            >
              {{ title || 'Ohne Titel' }}
            </h2>
            <input
              v-else
              v-model="title"
              type="text"
              placeholder="Was muss erledigt werden?"
              class="w-full bg-transparent text-lg font-semibold text-text-main placeholder:text-text-muted/50 outline-none"
            >
            <CollapsibleSection
              v-model="descExpanded"
              title="Beschreibung"
            >
              <MarkdownPreview
                v-if="!isEditing"
                :content="description"
                :resolve-image-url="resolveImageUrl"
                empty-text="Keine Beschreibung vorhanden."
              />
              <MarkdownEditor
                v-else
                v-model="description"
                v-model:mode="descriptionMode"
                :rows="5"
                allow-images
                :on-image-upload="uploadImageFile"
                :resolve-image-url="resolveImageUrl"
                placeholder="Beschreibung, Notizen oder Links hinzufügen..."
                @submit="handleSave"
              />
            </CollapsibleSection>
            <TodoAttachmentsSection
              v-if="isEditing || attachments.length > 0"
              :attachments="attachments"
              :data-url-cache="dataUrlCache"
              :readonly="!isEditing"
              :uploading="uploading"
              @upload="uploadFiles"
              @remove="removeAttachment"
              @insert-into-description="insertAttachmentIntoDescription"
            />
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
                :readonly="!isEditing"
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

          <TodoDetailSidebar
            v-model:project-id="projectId"
            v-model:activity-id="activityId"
            v-model:status-id="statusId"
            v-model:priority="priority"
            v-model:due-date="dueDate"
            v-model:estimate-input="estimateInput"
            v-model:tag-ids="tagIds"
            :is-editing="isEditing"
            :current-todo="currentTodo"
            :available-statuses="availableStatuses"
            :available-projects="availableProjects"
            :filtered-activities="filteredActivities"
          />
        </div>

        <TodoDetailFooter
          :is-edit-mode="isEditMode"
          :is-editing="isEditing"
          :saving="saving"
          :saved-feedback="savedFeedback"
          @delete="confirmDelete"
          @close="$emit('update:modelValue', false)"
          @edit="descriptionMode = 'write'; enterEditMode()"
          @cancel="cancelEditMode"
          @save="handleSave"
        />
      </DialogContent>
    </DialogPortal>
  </DialogRoot>

  <ConfirmDialog ref="confirmRef" />
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { DialogClose, DialogContent, DialogOverlay, DialogPortal, DialogRoot, DialogTitle } from 'reka-ui';
import { X } from 'lucide-vue-next';
import ConfirmDialog from '../../../../core/components/ConfirmDialog.vue';
import CollapsibleSection from '../../../../shared/ui/CollapsibleSection.vue';
import MarkdownEditor from '../../../../shared/ui/MarkdownEditor.vue';
import MarkdownPreview from '../../../../shared/ui/MarkdownPreview.vue';
import TodoAttachmentsSection from './TodoAttachmentsSection.vue';
import TodoDetailSidebar from './TodoDetailSidebar.vue';
import TodoDetailFooter from './TodoDetailFooter.vue';
import TodoGitLabInfoBanner from './TodoGitLabInfoBanner.vue';
import TodoExternalCommentsSection from './TodoExternalCommentsSection.vue';
import TodoChecklistEditor from './TodoChecklistEditor.vue';
import type { TodoDto, TodoStatus } from '../../api';
import type { Project } from '../../../project/api';
import type { Activity } from '../../../activity/api';
import { getExternalKey, isExternalTodo } from '../../board/composables/externalTodoHelpers';
import { useTodoDetailDialog } from '../composables/useTodoDetailDialog';

const props = defineProps<{
  modelValue: boolean; todo: TodoDto | null; initialEditMode?: boolean; defaultStatusId?: string | null;
  defaultProjectId?: string | null; projects?: Project[]; activities?: Activity[]; statuses?: TodoStatus[];
}>();
const emit = defineEmits<{ (e: 'update:modelValue', value: boolean): void; (e: 'saved'): void; (e: 'deleted'): void }>();

const confirmRef = ref<InstanceType<typeof ConfirmDialog> | null>(null);
const descExpanded = ref(true);
const checklistExpanded = ref(true);
const descriptionMode = ref<'write' | 'preview'>('write');

watch(
  () => [props.modelValue, props.todo] as const,
  ([isOpen, todo]) => {
    if (!isOpen) return;
    descriptionMode.value = todo?.description?.trim() ? 'preview' : 'write';
  },
  { immediate: true },
);

const {
  title, description, projectId, activityId, statusId, priority, dueDate, estimateInput, tagIds,
  newChecklistTitle, displayedChecklist, currentTodo, savedFeedback, availableProjects, availableStatuses,
  filteredActivities, isEditMode, isEditing, saving, checklistBusy, errorMessage,
  attachments, dataUrlCache, uploading, uploadImageFile, uploadFiles, removeAttachment,
  resolveImageUrl, insertAttachmentIntoDescription, enterEditMode, cancelEditMode,
  handleAddChecklistItem, handleToggleChecklistItem, handleDeleteChecklistItem, handleSave, handleDelete,
} = useTodoDetailDialog({
  getModelValue: () => props.modelValue, getTodoProp: () => props.todo,
  getInitialEditMode: () => props.initialEditMode,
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
