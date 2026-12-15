<template>
  <div>
    <AppDropdownMenu :items="menuItems">
      <button
        type="button"
        class="btn-icon p-1 text-text-muted hover:text-text-main hover:bg-surface-variant rounded-md transition cursor-pointer"
        aria-label="Aktionen"
      >
        <MoreVertical class="w-4 h-4" />
      </button>
    </AppDropdownMenu>

    <merge-entries-dialog
      ref="mergeDialogRef"
      @updated="emit('updated')"
    />
    <split-entry-dialog
      ref="splitDialogRef"
      @updated="emit('updated')"
    />

    <AppDialog
      :open="deleteDialog"
      title="Eintrag löschen"
      max-width="sm"
      @update:open="deleteDialog = $event"
    >
      <div class="flex items-start gap-3.5">
        <div class="w-9 h-9 rounded-xl bg-danger/10 text-danger border border-danger/20 flex items-center justify-center shrink-0">
          <Trash2 class="w-4.5 h-4.5" />
        </div>
        <p class="text-sm text-text-main leading-relaxed pt-0.5">
          Möchtest du diesen Zeiteintrag wirklich unwiderruflich löschen?
        </p>
      </div>

      <template #footer>
        <AppButton
          variant="ghost"
          size="sm"
          @click="deleteDialog = false"
        >
          Abbrechen
        </AppButton>
        <AppButton
          variant="danger"
          size="sm"
          @click="executeDelete"
        >
          Löschen
        </AppButton>
      </template>
    </AppDialog>
    <ConfirmDialog ref="restartConfirmRef" />
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import * as E from 'fp-ts/Either';
import ConfirmDialog from '../../../../core/components/ConfirmDialog.vue';
import { getTodo, startTodoTimer } from '../../../todo/api';
import {
  deleteTimeEntry,
  startTimeEntry,
  stopActiveTimeEntry,
  type TimelineEntryDto,
} from '../../api';
import MergeEntriesDialog from '../../components/MergeEntriesDialog.vue';
import SplitEntryDialog from '../../split_entry/components/SplitEntryDialog.vue';
import AppButton from '../../../../shared/ui/AppButton.vue';
import AppDialog from '../../../../shared/ui/AppDialog.vue';
import AppDropdownMenu from '../../../../shared/ui/AppDropdownMenu.vue';
import type { ContextMenuEntry } from '../../../../shared/ui/contextMenuTypes';
import {
  CheckSquare,
  GitMerge,
  MoreVertical,
  Pencil,
  Play,
  PlusCircle,
  Split,
  Square,
  Trash2,
} from 'lucide-vue-next';

const props = defineProps<{
  entry: TimelineEntryDto;
  allEntries?: TimelineEntryDto[];
}>();

const emit = defineEmits(['edit', 'updated', 'insert-after']);

const deleteDialog = ref(false);
const restartConfirmRef = ref<InstanceType<typeof ConfirmDialog> | null>(null);
const mergeDialogRef = ref<InstanceType<typeof MergeEntriesDialog> | null>(null);
const splitDialogRef = ref<InstanceType<typeof SplitEntryDialog> | null>(null);

const notifyTimelineChanged = (timerEvent: 'timer-started' | 'timer-stopped') => {
  window.dispatchEvent(new Event(timerEvent));
  window.dispatchEvent(new Event('todos-updated'));
  window.dispatchEvent(new Event('timeline-updated'));
  emit('updated');
};

const handleRestart = async () => {
  if (props.entry.todo_id) {
    const todoRes = await getTodo(props.entry.todo_id)();
    if (E.isRight(todoRes) && todoRes.right.status_system_role === 'done') {
      const confirmed = await restartConfirmRef.value?.open(
        `Das verknüpfte Todo „${todoRes.right.title}“ ist bereits abgeschlossen. Möchtest du trotzdem wieder Zeit darauf erfassen?`
      );
      if (!confirmed) return;
    }
    const projectId = E.isRight(todoRes) ? todoRes.right.project_id : null;
    if (E.isLeft(await startTodoTimer(props.entry.todo_id, projectId, props.entry.activity_id)())) return;
  } else if (E.isLeft(await startTimeEntry(props.entry.activity_id)())) {
    return;
  }
  notifyTimelineChanged('timer-started');
};

const handleStop = async () => {
  if (E.isLeft(await stopActiveTimeEntry()())) return;
  notifyTimelineChanged('timer-stopped');
};

const openLinkedTodo = () => {
  if (!props.entry.todo_id) return;
  window.dispatchEvent(new CustomEvent('open-todo-by-id', { detail: props.entry.todo_id }));
};

const isSameMergeTarget = (candidate: TimelineEntryDto): boolean =>
  candidate.activity_id === props.entry.activity_id &&
  candidate.todo_id === props.entry.todo_id;

const contiguousEntries = computed(() => {
  if (!props.allEntries?.length) return [];
  const myIndex = props.allEntries.findIndex((e) => e.id === props.entry.id);
  if (myIndex === -1) return [];

  const block: TimelineEntryDto[] = [props.entry];
  for (let i = myIndex + 1; i < props.allEntries.length; i++) {
    if (!isSameMergeTarget(props.allEntries[i])) break;
    block.push(props.allEntries[i]);
  }
  for (let i = myIndex - 1; i >= 0; i--) {
    if (!isSameMergeTarget(props.allEntries[i])) break;
    block.unshift(props.allEntries[i]);
  }
  return block.length > 1 ? block : [];
});

const openMerge = () => {
  if (mergeDialogRef.value && contiguousEntries.value.length > 0) {
    mergeDialogRef.value.open(contiguousEntries.value);
  }
};

const openSplit = () => {
  splitDialogRef.value?.open(props.entry, props.allEntries || []);
};

const executeDelete = async () => {
  await deleteTimeEntry(props.entry.id)();
  deleteDialog.value = false;
  emit('updated');
};

const menuItems = computed<ContextMenuEntry[]>(() => {
  const items: ContextMenuEntry[] = [];
  if (props.entry.end_time) {
    items.push({ type: 'item', id: 'entry-restart', label: 'Wieder starten', icon: Play, variant: 'primary', onSelect: () => void handleRestart() });
  } else {
    items.push({ type: 'item', id: 'entry-stop', label: 'Timer stoppen', icon: Square, variant: 'danger', onSelect: () => void handleStop() });
  }
  items.push({ type: 'item', id: 'entry-edit', label: 'Bearbeiten', icon: Pencil, onSelect: () => emit('edit') });
  if (props.entry.end_time) {
    items.push({ type: 'item', id: 'entry-insert-after', label: 'Zeitblock danach einfügen', icon: PlusCircle, onSelect: () => emit('insert-after') });
  }
  if (props.entry.todo_id) {
    items.push({ type: 'item', id: 'entry-open-todo', label: 'Todo öffnen', icon: CheckSquare, onSelect: openLinkedTodo });
  }
  if (contiguousEntries.value.length > 0) {
    items.push({ type: 'item', id: 'entry-merge', label: `${contiguousEntries.value.length} Einträge zusammenführen`, icon: GitMerge, onSelect: openMerge });
  }
  items.push({ type: 'item', id: 'entry-split', label: 'Spalten', icon: Split, onSelect: openSplit });
  items.push({ type: 'separator', id: 'entry-sep-danger' });
  items.push({ type: 'item', id: 'entry-delete', label: 'Löschen', icon: Trash2, variant: 'danger', onSelect: () => { deleteDialog.value = true; } });
  return items;
});

defineExpose({ menuItems });
</script>
