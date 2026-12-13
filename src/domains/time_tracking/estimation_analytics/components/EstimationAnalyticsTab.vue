<template>
  <AppStack gap="md">
    <!-- Filter Toolbar -->
    <AppCard padding="sm">
      <div class="flex flex-wrap items-end gap-3">
        <AppSelect
          v-model="selectedProjectId"
          label="Projekt"
          size="sm"
          class="min-w-[170px] flex-1 max-w-[260px]"
          :options="projectOptions"
        />

        <AppSelect
          v-model="toleranceSelectModel"
          label="Zielkorridor"
          size="sm"
          class="min-w-[170px] flex-1 max-w-[220px]"
          :options="toleranceOptions"
        />

        <label class="inline-flex items-center gap-2 h-8 px-2.5 rounded-lg border border-border bg-surface text-xs text-text-main cursor-pointer select-none hover:border-primary/50 transition">
          <input
            v-model="includeInProgress"
            type="checkbox"
            class="rounded border-border text-primary focus:ring-primary cursor-pointer"
          >
          <span>Laufende Tasks einschließen</span>
        </label>

        <div class="ml-auto">
          <AppButton
            variant="ghost"
            size="sm"
            :loading="loading"
            @click="reload"
          >
            <RefreshCw class="w-3.5 h-3.5 mr-1.5" />
            Aktualisieren
          </AppButton>
        </div>
      </div>
    </AppCard>

    <StatusBanner
      v-if="errorMessage"
      type="error"
      :text="errorMessage"
    />

    <div
      v-if="loading && totalAvailableCount === 0"
      class="flex items-center justify-center h-64 text-text-muted"
    >
      <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
    </div>

    <EmptyStateCard
      v-else-if="analyzedTasks.length === 0"
      :title="emptyStateTitle"
      :description="emptyStateDescription"
    >
      <template #icon>
        <Target class="w-5 h-5" />
      </template>
    </EmptyStateCard>

    <template v-else>
      <!-- 4 KPI Cards -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <AppCard
          v-for="kpi in kpiCards"
          :key="kpi.label"
          padding="sm"
        >
          <div class="space-y-1">
            <p class="text-xs font-medium text-text-muted">
              {{ kpi.label }}
            </p>
            <p
              class="text-2xl font-bold tracking-tight tabular-nums"
              :class="kpi.valueClass"
            >
              {{ kpi.value }}
            </p>
            <p class="text-[11px] text-text-muted truncate">
              {{ kpi.sublabel }}
            </p>
          </div>
        </AppCard>
      </div>

      <EstimationInsightCards :insights="insights" />

      <EstimationChartsSection
        :size-buckets="sizeBuckets"
        :summary="summary"
        :tolerance-percent="tolerancePercent"
      />

      <EstimationProjectTable
        :projects="projectStats"
        :top-deviations="topDeviations"
      />
    </template>
  </AppStack>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { RefreshCw, Target } from 'lucide-vue-next';
import AppStack from '../../../../shared/layout/AppStack.vue';
import AppButton from '../../../../shared/ui/AppButton.vue';
import AppCard from '../../../../shared/ui/AppCard.vue';
import AppSelect from '../../../../shared/ui/AppSelect.vue';
import EmptyStateCard from '../../../../shared/ui/EmptyStateCard.vue';
import StatusBanner from '../../../../shared/ui/StatusBanner.vue';
import {
  formatDecimal,
  formatSignedPercent,
} from '../composables/estimationAnalyticsHelpers';
import { useEstimationAnalytics } from '../composables/useEstimationAnalytics';
import EstimationChartsSection from './EstimationChartsSection.vue';
import EstimationInsightCards from './EstimationInsightCards.vue';
import EstimationProjectTable from './EstimationProjectTable.vue';

const TOLERANCE_OPTIONS = [
  { value: '0', label: 'Exakt ≤ Schätzung' },
  { value: '10', label: '±10 %', description: 'Standard' },
  { value: '15', label: '±15 %' },
  { value: '25', label: '±25 %' },
];

const {
  loading,
  errorMessage,
  includeInProgress,
  selectedProjectId,
  tolerancePercent,
  toleranceSelectModel,
  projectOptions,
  numberFormat,
  totalAvailableCount,
  analyzedTasks,
  summary,
  sizeBuckets,
  projectStats,
  topDeviations,
  insights,
  reload,
} = useEstimationAnalytics();

const toleranceOptions = TOLERANCE_OPTIONS;

const emptyStateTitle = computed(() =>
  totalAvailableCount.value === 0
    ? 'Noch keine Zeitschätzungen auswertbar'
    : 'Keine passenden Tasks für diesen Filter'
);

const emptyStateDescription = computed(() =>
  totalAvailableCount.value === 0
    ? 'Sobald Aufgaben eine Zeitschätzung und erfasste Zeit besitzen, erscheinen hier Trefferquote, Abweichungen und Erfahrungswerte.'
    : 'Aktiviere „Laufende Tasks einschließen“ oder wähle ein anderes Projekt, um Ergebnisse anzuzeigen.'
);

const medianClass = computed(() => {
  const med = summary.value.medianDeviationPercent;
  if (Math.abs(med) <= tolerancePercent.value) return 'text-success';
  return med > 0 ? 'text-warning' : 'text-info';
});

const kpiCards = computed(() => {
  const s = summary.value;
  const tolLabel = tolerancePercent.value === 0 ? 'Exakt ≤ Schätzung' : `Korridor ±${tolerancePercent.value} %`;
  let medSub = 'Im Median punktgenau';
  if (s.medianDeviationPercent > 0) medSub = 'Länger als geschätzt';
  else if (s.medianDeviationPercent < 0) medSub = 'Schneller als geschätzt';

  return [
    {
      label: 'Analysierte Tasks',
      value: String(s.totalCount),
      valueClass: 'text-text-main',
      sublabel: `${s.underestimatedCount} zu kurz · ${s.onTargetCount} im Rahmen · ${s.overestimatedCount} zu lang`,
    },
    {
      label: 'Trefferquote',
      value: `${Math.round(s.withinEstimatePercent)} %`,
      valueClass: s.withinEstimatePercent >= 70 ? 'text-success' : 'text-text-main',
      sublabel: tolLabel,
    },
    {
      label: 'Median-Abweichung',
      value: formatSignedPercent(s.medianDeviationPercent),
      valueClass: medianClass.value,
      sublabel: medSub,
    },
    {
      label: 'Empfohlener Faktor',
      value: `${formatDecimal(s.recommendedMultiplier, 2, numberFormat.value)}×`,
      valueClass: 'text-primary',
      sublabel: 'Median Ist / Schätzung',
    },
  ];
});
</script>
