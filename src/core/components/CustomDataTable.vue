<template>
  <div class="w-full flex flex-col">
    <DataTableToolbar
      v-model:search="internalSearch"
      :hide-search="hideSearch"
      :search-label="searchLabel"
      :hide-create="hideCreate"
      :create-label="createLabel"
      :columns="columnToggleItems"
      :is-column-customized="isColumnCustomized"
      @toggle-column="toggleColumn"
      @move-column="moveColumn"
      @reset-columns="resetColumns"
      @create="$emit('create')"
    >
      <template #toolbar-actions>
        <slot name="toolbar-actions" />
      </template>
    </DataTableToolbar>

    <div class="overflow-x-auto w-full">
      <table class="w-full text-left text-xs border-collapse">
        <thead>
          <tr
            v-for="headerGroup in table.getHeaderGroups()"
            :key="headerGroup.id"
            class="border-b border-border bg-surface-variant/40 text-text-muted font-semibold select-none"
          >
            <th
              v-for="header in headerGroup.headers"
              :key="header.id"
              :style="{ width: getColumnWidth(header.column.columnDef.meta) }"
              class="px-4 py-3"
            >
              <button
                v-if="header.column.getCanSort()"
                type="button"
                class="inline-flex items-center gap-1.5 hover:text-text-main transition cursor-pointer"
                @click="header.column.getToggleSortingHandler()?.($event)"
              >
                <span>{{ String(header.column.columnDef.header ?? '') }}</span>
                <ArrowUp
                  v-if="header.column.getIsSorted() === 'asc'"
                  class="w-3.5 h-3.5 text-primary"
                />
                <ArrowDown
                  v-else-if="header.column.getIsSorted() === 'desc'"
                  class="w-3.5 h-3.5 text-primary"
                />
                <ArrowUpDown
                  v-else
                  class="w-3.5 h-3.5 opacity-40"
                />
                <span
                  v-if="table.getState().sorting.length > 1 && header.column.getSortIndex() !== -1"
                  class="text-[10px] font-bold text-primary bg-primary/15 rounded px-1 leading-tight tabular-nums"
                >
                  {{ header.column.getSortIndex() + 1 }}
                </span>
              </button>
              <span v-else>{{ String(header.column.columnDef.header ?? '') }}</span>
            </th>
          </tr>
        </thead>
        <tbody class="divide-y divide-border/60">
          <tr
            v-for="row in table.getRowModel().rows"
            :key="row.id"
            class="hover:bg-surface-hover/60 transition-colors"
          >
            <td
              v-for="cell in row.getVisibleCells()"
              :key="cell.id"
              :class="[
                'px-4 py-3 text-text-main align-middle',
                copyableCells && cell.column.id !== 'custom_actions'
                  ? 'cursor-copy hover:bg-primary/5 transition-colors'
                  : '',
              ]"
              @dblclick="onCellDblClick(row.original, cell.column.id)"
            >
              <slot
                v-if="cell.column.id !== 'custom_actions'"
                :name="`item.${cell.column.id}`"
                :item="row.original"
              >
                {{ row.original[cell.column.id] }}
              </slot>
              <div
                v-else
                class="flex items-center justify-end gap-1"
              >
                <slot
                  name="actions"
                  :item="row.original"
                >
                  <AppTooltip text="Bearbeiten">
                    <button
                      type="button"
                      aria-label="Bearbeiten"
                      class="btn-icon p-1 text-text-muted hover:text-text-main hover:bg-surface-variant rounded-md transition"
                      @click="$emit('edit', row.original)"
                    >
                      <Pencil class="w-3.5 h-3.5" />
                    </button>
                  </AppTooltip>
                  <AppTooltip text="Löschen">
                    <button
                      type="button"
                      aria-label="Löschen"
                      class="btn-icon p-1 text-text-muted hover:text-danger hover:bg-danger/10 rounded-md transition"
                      @click="$emit('delete', row.original)"
                    >
                      <Trash2 class="w-3.5 h-3.5" />
                    </button>
                  </AppTooltip>
                </slot>
              </div>
            </td>
          </tr>
          <tr v-if="table.getRowModel().rows.length === 0">
            <td
              :colspan="table.getVisibleLeafColumns().length"
              class="px-4 py-8 text-center text-text-muted text-xs font-medium"
            >
              Keine Einträge gefunden.
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <DataTablePagination
      :page-index="table.getState().pagination.pageIndex"
      :page-size="table.getState().pagination.pageSize"
      :page-count="table.getPageCount()"
      :total-filtered="table.getFilteredRowModel().rows.length"
      :can-previous="table.getCanPreviousPage()"
      :can-next="table.getCanNextPage()"
      @previous="table.previousPage()"
      @next="table.nextPage()"
      @update:page-size="table.setPageSize($event)"
    />
  </div>
</template>

<script setup lang="ts" generic="T extends Record<string, any>">
import { computed, ref, toRef } from 'vue';
import DataTableToolbar, { type ColumnToggleItem } from './DataTableToolbar.vue';
import DataTablePagination from './DataTablePagination.vue';
import AppTooltip from '../../shared/ui/AppTooltip.vue';
import { ArrowDown, ArrowUp, ArrowUpDown, Pencil, Trash2 } from 'lucide-vue-next';
import { getColumnWidth, useDataTable, type DataTableHeader } from './useDataTable';

const props = defineProps<{
  headers: DataTableHeader[];
  items: T[];
  hideSearch?: boolean;
  searchLabel?: string;
  hideCreate?: boolean;
  hideActions?: boolean;
  createLabel?: string;
  copyableCells?: boolean;
  storageKey?: string;
  filterFn?: (item: T, query: string) => boolean;
}>();

const emit = defineEmits<{
  (e: 'edit', item: T): void;
  (e: 'delete', item: T): void;
  (e: 'create'): void;
  (e: 'cell-dblclick', payload: { item: T; columnKey: string; value: unknown }): void;
}>();

const internalSearch = ref('');

const {
  table, hideableColumns, moveColumn, resetColumns, isColumnCustomized,
  getProcessedRows, getVisibleColumnKeys,
} = useDataTable<T>({
  headers: toRef(props, 'headers'),
  items: toRef(props, 'items'),
  globalFilter: internalSearch,
  filterFn: toRef(props, 'filterFn'),
  hideActions: toRef(props, 'hideActions'),
  storageKey: toRef(props, 'storageKey'),
});

const onCellDblClick = (item: T, columnKey: string) => {
  if (columnKey === 'custom_actions' || columnKey === 'actions') return;
  emit('cell-dblclick', { item, columnKey, value: item[columnKey] });
};

defineExpose({ getProcessedRows, getVisibleColumnKeys });

const columnToggleItems = computed<ColumnToggleItem[]>(() =>
  hideableColumns.value.map((col) => ({
    id: col.id,
    label: String(col.columnDef.header ?? col.id),
    visible: col.getIsVisible(),
  }))
);

const toggleColumn = (id: string, visible: boolean) => {
  table.getColumn(id)?.toggleVisibility(visible);
};
</script>
