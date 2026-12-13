import { computed, ref, type Ref } from 'vue';
import {
  useVueTable,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  type ColumnDef,
  type SortingState,
  type VisibilityState,
  type PaginationState,
  type FilterFn,
} from '@tanstack/vue-table';

export interface DataTableHeader {
  title: string;
  key: string;
  sortKey?: string;
  sortable?: boolean;
  width?: string;
}

interface UseDataTableOptions<T extends Record<string, unknown>> {
  headers: Ref<DataTableHeader[]>;
  items: Ref<T[]>;
  globalFilter: Ref<string>;
  filterFn?: Ref<((item: T, query: string) => boolean) | undefined>;
  hideActions?: Ref<boolean>;
  defaultPageSize?: number;
}

function buildColumns<T extends Record<string, unknown>>(
  headers: DataTableHeader[],
  hideActions: boolean
): ColumnDef<T>[] {
  const dataHeaders = headers.filter(
    (h) => h.key !== 'actions' && h.key !== 'custom_actions'
  );
  const cols: ColumnDef<T>[] = dataHeaders.map(
    (h): ColumnDef<T> => ({
      id: h.key,
      accessorKey: h.sortKey ?? h.key,
      header: h.title,
      enableSorting: h.sortable !== false,
      meta: { width: h.width },
    })
  );
  if (!hideActions) {
    cols.push({
      id: 'custom_actions',
      header: '',
      enableSorting: false,
      enableHiding: false,
      meta: { width: '80px' },
    });
  }
  return cols;
}

function createGlobalFilter<T extends Record<string, unknown>>(
  filterFn?: Ref<((item: T, query: string) => boolean) | undefined>
): FilterFn<T> {
  return (row, _columnId, filterValue) => {
    const query = String(filterValue ?? '').trim().toLowerCase();
    if (!query) return true;
    if (filterFn?.value) return filterFn.value(row.original, query);
    return Object.values(row.original).some((val) =>
      String(val ?? '').toLowerCase().includes(query)
    );
  };
}

export function getColumnWidth(meta: unknown): string | undefined {
  if (meta && typeof meta === 'object' && 'width' in meta) {
    return (meta as { width?: string }).width;
  }
  return undefined;
}

export function useDataTable<T extends Record<string, unknown>>(
  options: UseDataTableOptions<T>
) {
  const sorting = ref<SortingState>([]);
  const columnVisibility = ref<VisibilityState>({});
  const pagination = ref<PaginationState>({
    pageIndex: 0,
    pageSize: options.defaultPageSize ?? 15,
  });

  const columns = computed(() =>
    buildColumns<T>(options.headers.value, Boolean(options.hideActions?.value))
  );

  const table = useVueTable<T>({
    get data() {
      return options.items.value;
    },
    get columns() {
      return columns.value;
    },
    state: {
      get sorting() {
        return sorting.value;
      },
      get globalFilter() {
        return options.globalFilter.value;
      },
      get columnVisibility() {
        return columnVisibility.value;
      },
      get pagination() {
        return pagination.value;
      },
    },
    onSortingChange: (u) => {
      sorting.value = typeof u === 'function' ? u(sorting.value) : u;
    },
    onColumnVisibilityChange: (u) => {
      columnVisibility.value = typeof u === 'function' ? u(columnVisibility.value) : u;
    },
    onPaginationChange: (u) => {
      pagination.value = typeof u === 'function' ? u(pagination.value) : u;
    },
    globalFilterFn: createGlobalFilter(options.filterFn),
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });

  const hideableColumns = computed(() =>
    table.getAllLeafColumns().filter((col) => col.getCanHide())
  );

  const getProcessedRows = (): T[] =>
    table.getSortedRowModel().rows.map((r) => r.original);

  const getVisibleColumnKeys = (): string[] =>
    table
      .getVisibleLeafColumns()
      .map((c) => c.id)
      .filter((id) => id !== 'actions' && id !== 'custom_actions');

  return { table, hideableColumns, getProcessedRows, getVisibleColumnKeys };
}
