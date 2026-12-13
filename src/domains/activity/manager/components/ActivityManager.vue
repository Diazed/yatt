<template>
  <div class="h-full flex flex-col">
    <div class="card overflow-hidden">
      <custom-data-table
        :headers="headers"
        :items="activities"
        :filter-fn="filterActivity"
        search-label="Tätigkeit suchen..."
        create-label="Neue Tätigkeit"
        @create="openDialog()"
        @edit="openDialog"
        @delete="deleteItem"
      >
        <template #[`item.project`]="{ item }">
          <span class="text-xs text-text-muted">{{ getProjectName(item.project_id) }}</span>
        </template>
        <template #[`item.name`]="{ item }">
          <div class="flex items-center gap-2">
            <AppTooltip
              v-if="item.icon"
              :text="formatIconDisplayName(item.icon)"
            >
              <span class="inline-flex items-center justify-center w-6 h-6 rounded-md bg-surface-variant/80 border border-border/60 text-text-muted shrink-0">
                <DynamicLucideIcon
                  :name="item.icon"
                  icon-class="w-3.5 h-3.5"
                />
              </span>
            </AppTooltip>
            <span class="font-medium text-text-main">{{ item.name }}</span>
          </div>
        </template>
        <template #[`item.color`]="{ item }">
          <AppTooltip
            v-if="item.color"
            :text="item.color"
          >
            <span
              class="inline-block w-4 h-4 rounded-full border border-white/15 shadow-xs"
              :style="{ backgroundColor: item.color }"
            />
          </AppTooltip>
          <span
            v-else
            class="text-text-muted/40"
          >—</span>
        </template>
        <template #[`item.custom_fields`]="{ item }">
          <div class="flex flex-wrap gap-1">
            <span
              v-for="cf in item.custom_fields"
              :key="cf.id"
              class="px-2 py-0.5 rounded text-[11px] bg-surface-variant text-text-muted border border-border"
            >
              <strong class="text-text-main font-semibold">{{ cf.field_name }}:</strong> {{ cf.field_value }}
            </span>
          </div>
        </template>
      </custom-data-table>
    </div>

    <activity-edit-dialog
      v-model="dialog"
      :activity="selectedActivity"
      :projects="projects"
      @saved="loadData"
    />

    <confirm-dialog ref="confirmDialogRef" />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import CustomDataTable from '../../../../core/components/CustomDataTable.vue';
import ConfirmDialog from '../../../../core/components/ConfirmDialog.vue';
import AppTooltip from '../../../../shared/ui/AppTooltip.vue';
import DynamicLucideIcon from '../../../../shared/ui/DynamicLucideIcon.vue';
import { formatIconDisplayName } from '../../../../shared/ui/iconPickerCatalog';
import ActivityEditDialog from '../../components/ActivityEditDialog.vue';
import type { Activity } from '../../api';
import { useActivityManager } from '../composables/useActivityManager';

const confirmDialogRef = ref<InstanceType<typeof ConfirmDialog> | null>(null);

const headers = [
  { title: 'Name', key: 'name' },
  { title: 'Farbe', key: 'color' },
  { title: 'Projekt', key: 'project' },
  { title: 'Zusatzfelder', key: 'custom_fields' },
];

const {
  projects,
  activities,
  dialog,
  selectedActivity,
  loadData,
  openDialog,
  executeDelete,
  getProjectName,
  filterActivity,
} = useActivityManager();

const deleteItem = async (item: Activity) => {
  const isConfirmed = await confirmDialogRef.value?.open(
    `Möchtest du die Tätigkeit "${item.name}" wirklich löschen?`
  );
  if (isConfirmed) {
    await executeDelete(item);
  }
};

onMounted(() => {
  loadData();
});
</script>
