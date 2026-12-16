<template>
  <PageContainer>
    <AppStack gap="md">
      <!-- Filters Card -->
      <AppCard padding="sm">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <ReportingPeriodPager
            :unit="periodUnit"
            :start-date="startDateObj"
            :end-date="endDateObj"
            :active-preset="activePreset"
            :loading="loading"
            @select-unit="selectPeriodUnit"
            @step="stepPeriod"
            @jump-current="jumpToCurrentPeriod"
            @select-range="selectRange"
          />
          <AppButton
            variant="secondary"
            size="sm"
            @click="openCreateAdjustment"
          >
            <CalendarPlus class="w-3.5 h-3.5 mr-1.5" />
            Soll-Zeit anpassen
          </AppButton>
        </div>
      </AppCard>

      <!-- Data Table Card -->
      <AppCard padding="none">
        <CustomDataTable
          ref="dataTableRef"
          :headers="reportHeaders"
          :items="tableItems"
          storage-key="reporting-table"
          hide-create
          copyable-cells
          search-label="Reporting durchsuchen..."
          @cell-dblclick="onCellDblClick"
        >
          <template #toolbar-actions>
            <AppButton
              variant="secondary"
              size="sm"
              :disabled="tableItems.length === 0"
              @click="onCopyAllForExcel"
            >
              <ClipboardCopy class="w-3.5 h-3.5 mr-1.5" />
              Für Excel kopieren
            </AppButton>
            <AppButton
              variant="secondary"
              size="sm"
              :disabled="tableItems.length === 0"
              @click="onDownloadCsv"
            >
              <Download class="w-3.5 h-3.5 mr-1.5" />
              CSV exportieren
            </AppButton>
          </template>
          <template #[`item.activity`]="{ item }">
            <div class="flex items-center gap-1.5 flex-wrap">
              <span>{{ item.activity }}</span>
              <span
                v-if="item.meetingName"
                class="inline-flex items-center gap-1 px-1.5 py-0.25 rounded-md text-[11px] font-medium bg-primary/10 text-primary border border-primary/25 max-w-[200px]"
              >
                <CalendarClock class="w-3 h-3 shrink-0" />
                <span class="truncate">{{ item.meetingName }}</span>
              </span>
            </div>
          </template>
          <template #[`item.duration`]="{ item }">
            <strong class="font-semibold text-primary">{{ formatDuration(item.durationSeconds) }}</strong>
          </template>
          <template #[`item.tags`]="{ item }">
            <div class="flex flex-wrap gap-1">
              <span
                v-for="tag in item.tags"
                :key="tag.id"
                class="px-2 py-0.5 rounded text-[11px] font-medium border"
                :style="{
                  backgroundColor: tag.color ? `${tag.color}15` : 'var(--color-surface-variant)',
                  borderColor: tag.color ? `${tag.color}40` : 'var(--color-border)',
                  color: tag.color || 'var(--color-text-main)',
                }"
              >
                {{ tag.name }}
              </span>
            </div>
          </template>
          <template #actions="{ item }">
            <AppTooltip text="Zeile für Excel kopieren">
              <button
                type="button"
                aria-label="Zeile für Excel kopieren"
                class="btn-icon p-1 text-text-muted hover:text-text-main hover:bg-surface-variant rounded-md transition cursor-pointer"
                @click="onCopyRow(item)"
              >
                <Copy class="w-3.5 h-3.5" />
              </button>
            </AppTooltip>
          </template>
        </CustomDataTable>

        <ReportingSummaryFooter
          :summary="summary"
          :day-adjustments="dayAdjustments"
          :format-duration="formatDuration"
          :format-signed-duration="formatSignedDuration"
          @edit-adjustment="openEditAdjustment"
          @remove-adjustment="removeDayAdjustment"
        />
      </AppCard>
    </AppStack>

    <DayAdjustmentDialog
      v-model:open="adjustmentDialogOpen"
      :initial-date="startDateStr"
      :initial-end-date="endDateStr"
      :existing-adjustment="editingAdjustment"
    />

    <ReportingExportToast :message="toastMessage" />
  </PageContainer>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import PageContainer from '../shared/layout/PageContainer.vue';
import AppStack from '../shared/layout/AppStack.vue';
import AppCard from '../shared/ui/AppCard.vue';
import AppButton from '../shared/ui/AppButton.vue';
import AppTooltip from '../shared/ui/AppTooltip.vue';
import ReportingPeriodPager from '../domains/time_tracking/reporting/components/ReportingPeriodPager.vue';
import CustomDataTable from '../core/components/CustomDataTable.vue';
import DayAdjustmentDialog from '../domains/time_tracking/components/DayAdjustmentDialog.vue';
import ReportingSummaryFooter from '../domains/time_tracking/reporting/components/ReportingSummaryFooter.vue';
import ReportingExportToast from '../domains/time_tracking/reporting/components/ReportingExportToast.vue';
import { useReporting } from '../domains/time_tracking/reporting/composables/useReporting';
import { useReportingExport } from '../domains/time_tracking/reporting/composables/useReportingExport';
import type { ReportRow } from '../domains/time_tracking/reporting/composables/reportingHelpers';
import type { DayAdjustment } from '../domains/time_tracking/api';
import { CalendarClock, CalendarPlus, ClipboardCopy, Copy, Download } from 'lucide-vue-next';

const {
  loading, startDateObj, endDateObj, periodUnit, activePreset, startDateStr, endDateStr,
  timeFormat, numberFormat, headers, tableItems, dayAdjustments, summary,
  selectPeriodUnit, stepPeriod, jumpToCurrentPeriod, selectRange,
  removeDayAdjustment, formatDuration, formatSignedDuration,
} = useReporting();

const { toastMessage, copyCell, copySingleRow, copyAllRowsForExcel, downloadCsv } =
  useReportingExport({ timeFormat, numberFormat });

interface DataTableExpose {
  getProcessedRows: () => ReportRow[];
  getVisibleColumnKeys: () => string[];
}

const dataTableRef = ref<DataTableExpose | null>(null);

const getExportScope = () => {
  const rows = dataTableRef.value?.getProcessedRows() ?? tableItems.value;
  const visibleKeys = dataTableRef.value?.getVisibleColumnKeys();
  const headerMap = new Map(headers.value.map((h) => [h.key, h]));
  const visibleHeaders = visibleKeys
    ? visibleKeys.map((k) => headerMap.get(k)).filter((h): h is (typeof headers.value)[number] => Boolean(h))
    : headers.value;
  return { rows, visibleHeaders };
};

const onCellDblClick = (payload: { item: ReportRow; columnKey: string }) => {
  void copyCell(payload.item, payload.columnKey);
};

const onCopyRow = (row: ReportRow) => {
  const { visibleHeaders } = getExportScope();
  void copySingleRow(row, visibleHeaders);
};

const onCopyAllForExcel = () => {
  const { rows, visibleHeaders } = getExportScope();
  void copyAllRowsForExcel(rows, visibleHeaders);
};

const onDownloadCsv = () => {
  const { rows, visibleHeaders } = getExportScope();
  downloadCsv(rows, visibleHeaders, startDateStr.value, endDateStr.value);
};

const adjustmentDialogOpen = ref(false);
const editingAdjustment = ref<DayAdjustment | null>(null);

const openCreateAdjustment = () => {
  editingAdjustment.value = null;
  adjustmentDialogOpen.value = true;
};

const openEditAdjustment = (adj: DayAdjustment) => {
  editingAdjustment.value = adj;
  adjustmentDialogOpen.value = true;
};

const reportHeaders = computed(() =>
  headers.value.map((h) => ({
    ...h,
    sortKey: h.key === 'duration' ? 'durationSeconds' : undefined,
    sortable: h.key !== 'tags',
  }))
);
</script>
