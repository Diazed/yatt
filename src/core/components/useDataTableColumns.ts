import { computed, ref, watch, type Ref } from 'vue';
import type { ColumnOrderState, VisibilityState } from '@tanstack/vue-table';
import type { DataTableHeader } from './useDataTable';

interface StoredTablePrefs {
  visibility?: VisibilityState;
  order?: string[];
}

function getStorageFullKey(storageKey: string): string {
  return `yatt:datatable:${storageKey}`;
}

function loadTablePrefs(storageKey?: string): StoredTablePrefs {
  if (!storageKey) return {};
  try {
    const raw = localStorage.getItem(getStorageFullKey(storageKey));
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as StoredTablePrefs) : {};
  } catch {
    return {};
  }
}

function saveTablePrefs(storageKey: string, prefs: StoredTablePrefs): void {
  try {
    localStorage.setItem(getStorageFullKey(storageKey), JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

function buildDefaultVisibility(headers: DataTableHeader[]): VisibilityState {
  const vis: VisibilityState = {};
  for (const h of headers) {
    if (h.defaultHidden) vis[h.key] = false;
  }
  return vis;
}

function normalizeColumnOrder(
  order: string[],
  headers: DataTableHeader[],
  hideActions: boolean
): string[] {
  if (order.length === 0) return [];
  const dataKeys = headers
    .filter((h) => h.key !== 'actions' && h.key !== 'custom_actions')
    .map((h) => h.key);
  const validOrdered = order.filter((id) => dataKeys.includes(id));
  const missing = dataKeys.filter((id) => !validOrdered.includes(id));
  const combined = [...validOrdered, ...missing];
  return hideActions ? combined : [...combined, 'custom_actions'];
}

function syncDefaultsForHeaders(
  newHeaders: DataTableHeader[],
  columnVisibility: Ref<VisibilityState>,
  columnOrder: Ref<ColumnOrderState>,
  hideActions: boolean
): void {
  const nextVis = { ...columnVisibility.value };
  let visChanged = false;
  for (const h of newHeaders) {
    if (h.defaultHidden && !(h.key in nextVis)) {
      nextVis[h.key] = false;
      visChanged = true;
    }
  }
  if (visChanged) columnVisibility.value = nextVis;
  if (columnOrder.value.length > 0) {
    columnOrder.value = normalizeColumnOrder(columnOrder.value, newHeaders, hideActions);
  }
}

export function useDataTableColumns(options: {
  headers: Ref<DataTableHeader[]>;
  hideActions?: Ref<boolean>;
  storageKey?: Ref<string | undefined>;
}) {
  const initialPrefs = loadTablePrefs(options.storageKey?.value);
  const columnVisibility = ref<VisibilityState>({ ...(initialPrefs.visibility ?? {}) });
  const columnOrder = ref<ColumnOrderState>(
    normalizeColumnOrder(initialPrefs.order ?? [], options.headers.value, Boolean(options.hideActions?.value))
  );

  watch(
    options.headers,
    (newHeaders) => syncDefaultsForHeaders(newHeaders, columnVisibility, columnOrder, Boolean(options.hideActions?.value)),
    { immediate: true }
  );

  watch(
    [columnVisibility, columnOrder],
    ([vis, order]) => {
      const key = options.storageKey?.value;
      if (key) saveTablePrefs(key, { visibility: vis, order: order.filter((id) => id !== 'custom_actions') });
    },
    { deep: true }
  );

  const moveColumn = (id: string, direction: -1 | 1, orderedHideableIds: string[]): void => {
    const orderedIds = [...orderedHideableIds];
    const idx = orderedIds.indexOf(id);
    const target = idx + direction;
    if (idx === -1 || target < 0 || target >= orderedIds.length) return;
    const temp = orderedIds[idx];
    orderedIds[idx] = orderedIds[target];
    orderedIds[target] = temp;
    columnOrder.value = options.hideActions?.value
      ? orderedIds
      : [...orderedIds, 'custom_actions'];
  };

  const resetColumns = (): void => {
    columnVisibility.value = buildDefaultVisibility(options.headers.value);
    columnOrder.value = [];
    const key = options.storageKey?.value;
    if (!key) return;
    try {
      localStorage.removeItem(getStorageFullKey(key));
    } catch {
      // Ignore storage errors
    }
  };

  const isColumnCustomized = computed(() => {
    if (columnOrder.value.length > 0) return true;
    return options.headers.value.some((h) => {
      const expectedVisible = !h.defaultHidden;
      const actualVisible = columnVisibility.value[h.key] !== false;
      return expectedVisible !== actualVisible;
    });
  });

  return { columnVisibility, columnOrder, moveColumn, resetColumns, isColumnCustomized };
}
