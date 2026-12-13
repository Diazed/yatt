<template>
  <div class="h-full flex flex-col">
    <div class="card overflow-hidden">
      <custom-data-table
        :headers="headers"
        :items="tags"
        :filter-fn="filterTag"
        search-label="Tag suchen..."
        create-label="Neuer Tag"
        @create="openDialog()"
        @edit="openDialog"
        @delete="deleteItem"
      >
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
      </custom-data-table>
    </div>

    <TagDialog
      v-model="dialog"
      v-model:edited-item="editedItem"
      @save="save"
    />

    <confirm-dialog ref="confirmDialogRef" />
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import CustomDataTable from '../../../../core/components/CustomDataTable.vue';
import ConfirmDialog from '../../../../core/components/ConfirmDialog.vue';
import AppTooltip from '../../../../shared/ui/AppTooltip.vue';
import TagDialog from '../../components/TagDialog.vue';
import type { Tag } from '../../api';
import { useTagManager } from '../composables/useTagManager';

const {
  tags,
  dialog,
  editedItem,
  filterTag,
  openDialog,
  save,
  executeDelete,
} = useTagManager();

const confirmDialogRef = ref<InstanceType<typeof ConfirmDialog> | null>(null);

const headers = [
  { title: 'Name', key: 'name' },
  { title: 'Farbe', key: 'color' },
];

const deleteItem = async (item: Tag) => {
  const isConfirmed = await confirmDialogRef.value?.open(
    `Möchtest du den Tag "${item.name}" wirklich löschen?`
  );
  if (isConfirmed) {
    await executeDelete(item);
  }
};
</script>
