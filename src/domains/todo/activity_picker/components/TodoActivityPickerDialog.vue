<template>
  <BaseDialog
    :model-value="modelValue"
    title="Tätigkeit zum Starten wählen"
    confirm-text="Timer starten"
    max-width="500px"
    @update:model-value="$emit('update:modelValue', $event)"
    @confirm="handleConfirm"
    @cancel="handleCancel"
  >
    <div class="space-y-4">
      <div
        v-if="todo"
        class="px-3.5 py-2.5 rounded-xl bg-surface-variant/30 border border-border/80 space-y-0.5"
      >
        <p class="text-[11px] font-medium uppercase tracking-wider text-text-muted">
          Todo
        </p>
        <p class="text-sm font-semibold text-text-main line-clamp-2">
          <span
            v-if="todo.gitlab_iid"
            class="text-primary font-mono font-normal mr-1.5"
          >#{{ todo.gitlab_iid }}</span>
          {{ todo.title }}
        </p>
      </div>

      <p class="text-xs text-text-muted leading-relaxed">
        Diesem Todo ist noch keine Tätigkeit zugewiesen. Wähle Projekt und Tätigkeit – die Zuordnung wird gespeichert.
      </p>

      <div class="space-y-3 pt-1">
        <AppSelect
          v-model="selectedProjectId"
          label="Projekt *"
          class="w-full"
          :disabled="loadingData || saving"
          :options="[
            { value: '', label: 'Bitte Projekt wählen...' },
            ...availableProjects.map((p) => ({ value: p.id, label: p.name })),
          ]"
        />

        <div>
          <AppSelect
            v-model="selectedActivityId"
            label="Tätigkeit *"
            class="w-full"
            :disabled="!selectedProjectId || loadingData || saving"
            :options="[
              { value: '', label: selectedProjectId ? 'Bitte Tätigkeit wählen...' : 'Zuerst Projekt wählen...' },
              ...filteredActivities.map((a) => ({ value: a.id, label: a.name })),
            ]"
          />
          <p
            v-if="selectedProjectId && !loadingData && filteredActivities.length === 0"
            class="text-xs text-warning mt-1"
          >
            Keine Tätigkeiten für dieses Projekt vorhanden.
          </p>
        </div>
      </div>

      <p
        v-if="errorMessage"
        class="text-xs text-danger"
      >
        {{ errorMessage }}
      </p>
    </div>
  </BaseDialog>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import * as E from 'fp-ts/Either';
import BaseDialog from '../../../../core/components/BaseDialog.vue';
import AppSelect from '../../../../shared/ui/AppSelect.vue';
import { startTodoTimer, type TodoDto } from '../../api';
import { getProjects, type Project } from '../../../project/api';
import { getAllActivities, type Activity } from '../../../activity/api';
import {
  EVENT_TIMER_STARTED,
  EVENT_TIMER_UPDATED,
  EVENT_TODOS_UPDATED,
  dispatchAppEvents,
  formatAppError,
} from '../../board/composables/todoHelpers';

const props = defineProps<{
  modelValue: boolean;
  todo: TodoDto | null;
  projects?: Project[];
  activities?: Activity[];
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void;
  (e: 'started'): void;
}>();

const localProjects = ref<Project[]>([]);
const localActivities = ref<Activity[]>([]);
const selectedProjectId = ref('');
const selectedActivityId = ref('');
const loadingData = ref(false);
const saving = ref(false);
const errorMessage = ref('');

const availableProjects = computed(() =>
  props.projects && props.projects.length > 0 ? props.projects : localProjects.value
);

const availableActivities = computed(() =>
  props.activities && props.activities.length > 0 ? props.activities : localActivities.value
);

const filteredActivities = computed(() => {
  if (!selectedProjectId.value) return [];
  return availableActivities.value.filter((a) => a.project_id === selectedProjectId.value);
});

const ensureDataLoaded = async () => {
  const needsProjects = !props.projects || props.projects.length === 0;
  const needsActivities = !props.activities || props.activities.length === 0;
  if (!needsProjects && !needsActivities) return;

  loadingData.value = true;
  if (needsProjects) {
    const res = await getProjects()();
    if (E.isRight(res)) localProjects.value = res.right;
  }
  if (needsActivities) {
    const res = await getAllActivities()();
    if (E.isRight(res)) localActivities.value = res.right;
  }
  loadingData.value = false;
};

watch(
  () => [props.modelValue, props.todo] as const,
  async ([isOpen, todo]) => {
    if (!isOpen) return;
    errorMessage.value = '';
    await ensureDataLoaded();

    if (todo?.project_id) {
      selectedProjectId.value = todo.project_id;
    } else if (availableProjects.value.length > 0) {
      selectedProjectId.value = availableProjects.value[0].id;
    } else {
      selectedProjectId.value = '';
    }

    const matching = filteredActivities.value;
    selectedActivityId.value = matching.length > 0 ? matching[0].id : '';
  },
  { immediate: true }
);

watch(selectedProjectId, () => {
  const stillValid = filteredActivities.value.some((a) => a.id === selectedActivityId.value);
  if (!stillValid) {
    selectedActivityId.value =
      filteredActivities.value.length > 0 ? filteredActivities.value[0].id : '';
  }
});

const handleCancel = () => {
  emit('update:modelValue', false);
};

const handleConfirm = async () => {
  if (!props.todo) return;
  if (!selectedProjectId.value || !selectedActivityId.value) {
    errorMessage.value = 'Bitte Projekt und Tätigkeit auswählen.';
    return;
  }

  saving.value = true;
  errorMessage.value = '';
  const res = await startTodoTimer(
    props.todo.id,
    selectedProjectId.value,
    selectedActivityId.value
  )();
  saving.value = false;

  if (E.isRight(res)) {
    dispatchAppEvents([EVENT_TIMER_STARTED, EVENT_TIMER_UPDATED, EVENT_TODOS_UPDATED]);
    emit('started');
    emit('update:modelValue', false);
  } else {
    errorMessage.value = formatAppError(res.left, 'Timer konnte nicht gestartet werden');
  }
};
</script>
