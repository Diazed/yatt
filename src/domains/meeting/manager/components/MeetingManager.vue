<template>
  <div class="h-full flex flex-col">
    <div class="card overflow-hidden">
      <custom-data-table
        :headers="headers"
        :items="meetings"
        :filter-fn="filterMeeting"
        search-label="Meeting suchen..."
        create-label="Neues Meeting"
        @create="openDialog()"
        @edit="openDialog"
        @delete="deleteItem"
      >
        <template #[`item.days_of_week`]="{ item }">
          <span class="text-xs text-text-muted">{{ formatDays(item.days_of_week) }}</span>
        </template>
        <template #[`item.activity_id`]="{ item }">
          <span class="text-xs font-medium text-text-main">{{ getActivityName(item.activity_id) }}</span>
        </template>
      </custom-data-table>
    </div>

    <MeetingDialog
      v-model="dialog"
      v-model:edited-item="editedItem"
      v-model:selected-days="selectedDays"
      v-model:selected-tags="selectedTags"
      :day-names="dayNames"
      @save="save"
    />

    <confirm-dialog ref="confirmDialogRef" />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import CustomDataTable from '../../../../core/components/CustomDataTable.vue';
import ConfirmDialog from '../../../../core/components/ConfirmDialog.vue';
import MeetingDialog from '../../components/MeetingDialog.vue';
import type { Meeting } from '../../api';
import { useMeetingManager } from '../composables/useMeetingManager';

const {
  meetings,
  dialog,
  dayNames,
  editedItem,
  selectedDays,
  selectedTags,
  filterMeeting,
  loadItems,
  loadDependencies,
  getActivityName,
  formatDays,
  openDialog,
  save,
  executeDelete,
} = useMeetingManager();

const confirmDialogRef = ref<InstanceType<typeof ConfirmDialog> | null>(null);

const headers = [
  { title: 'Name', key: 'name' },
  { title: 'Startzeit', key: 'start_time' },
  { title: 'Wochentage', key: 'days_of_week' },
  { title: 'Tätigkeit', key: 'activity_id' },
];

const deleteItem = async (item: Meeting) => {
  const isConfirmed = await confirmDialogRef.value?.open(
    `Möchtest du das Meeting "${item.name}" wirklich löschen?`
  );
  if (isConfirmed) {
    await executeDelete(item);
  }
};

onMounted(() => {
  loadDependencies();
  loadItems();
});
</script>
