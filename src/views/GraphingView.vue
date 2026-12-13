<template>
  <PageContainer>
    <TabsRoot
      v-model="activeTab"
      class="space-y-4"
    >
      <TabsList class="inline-flex items-center gap-1 bg-surface-variant/80 border border-border p-1 rounded-xl">
        <TabsTrigger
          value="time"
          class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer text-text-muted hover:text-text-main data-[state=active]:bg-surface data-[state=active]:text-primary data-[state=active]:shadow-xs"
        >
          <BarChart3 class="w-3.5 h-3.5" />
          <span>Zeitauswertung</span>
        </TabsTrigger>
        <TabsTrigger
          value="estimations"
          class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer text-text-muted hover:text-text-main data-[state=active]:bg-surface data-[state=active]:text-primary data-[state=active]:shadow-xs"
        >
          <Target class="w-3.5 h-3.5" />
          <span>Zeitschätzungen</span>
        </TabsTrigger>
      </TabsList>

      <TabsContent
        value="time"
        class="focus:outline-none"
      >
        <AppStack gap="md">
          <!-- Unified Toolbar for Date Range & Chart Configuration -->
          <AppCard padding="sm">
            <div class="flex flex-wrap items-end gap-3">
              <div class="min-w-[210px] flex-1">
                <date-range-filter
                  :loading="loading"
                  :default-preset="defaultDatePreset"
                  @update:date-range="setDateRange"
                />
              </div>

              <AppSelect
                v-model="selectedChartType"
                label="Diagramm-Typ"
                size="sm"
                class="min-w-[140px] flex-1"
                :options="chartTypes.map((ct) => ({ value: ct.value, label: ct.title }))"
              />

              <AppSelect
                v-model="selectedXAxis"
                label="X-Achse"
                size="sm"
                class="min-w-[130px] flex-1"
                :options="xAxisOptions.map((x) => ({ value: x.value, label: x.title }))"
              />

              <AppSelect
                v-model="selectedYAxis"
                label="Y-Achse"
                size="sm"
                class="min-w-[130px] flex-1"
                :options="yAxisOptions.map((y) => ({ value: y.value, label: y.title }))"
              />

              <AppSelect
                v-if="selectedChartType !== 'pie' && selectedChartType !== 'doughnut'"
                v-model="selectedStacking"
                label="Aufschlüsseln"
                size="sm"
                class="min-w-[130px] flex-1"
                :options="stackingOptions.map((st) => ({ value: st.value, label: st.title }))"
              />
            </div>
          </AppCard>

          <!-- Chart Display -->
          <AppCard padding="md">
            <div
              v-if="loading"
              class="flex items-center justify-center h-96 text-text-muted"
            >
              <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
            </div>
            <div
              v-else-if="!chartData.labels || chartData.labels.length === 0"
              class="flex items-center justify-center h-96 text-text-muted text-sm font-medium"
            >
              Keine Daten für den gewählten Zeitraum.
            </div>
            <div
              v-else
              class="relative h-96 w-full"
            >
              <Bar
                v-if="selectedChartType === 'bar' || selectedChartType === 'stacked-bar'"
                :data="chartData"
                :options="chartOptions"
              />
              <Line
                v-else-if="selectedChartType === 'line'"
                :data="chartData"
                :options="chartOptions"
              />
              <Pie
                v-else-if="selectedChartType === 'pie'"
                :data="chartData"
                :options="chartOptions"
              />
              <Doughnut
                v-else-if="selectedChartType === 'doughnut'"
                :data="chartData"
                :options="chartOptions"
              />
            </div>
          </AppCard>
        </AppStack>
      </TabsContent>

      <TabsContent
        value="estimations"
        class="focus:outline-none"
      >
        <EstimationAnalyticsTab v-if="activeTab === 'estimations'" />
      </TabsContent>
    </TabsRoot>
  </PageContainer>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { TabsContent, TabsList, TabsRoot, TabsTrigger } from 'reka-ui';
import { BarChart3, Target } from 'lucide-vue-next';
import PageContainer from '../shared/layout/PageContainer.vue';
import AppStack from '../shared/layout/AppStack.vue';
import AppCard from '../shared/ui/AppCard.vue';
import AppSelect from '../shared/ui/AppSelect.vue';
import DateRangeFilter from '../core/components/DateRangeFilter.vue';
import EstimationAnalyticsTab from '../domains/time_tracking/estimation_analytics/components/EstimationAnalyticsTab.vue';
import { useGraphing } from '../domains/time_tracking/graphing/composables/useGraphing';

import {
  Chart as ChartJS,
  Title,
  Tooltip,
  Legend,
  BarElement,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  ArcElement,
} from 'chart.js';
import { Bar, Line, Pie, Doughnut } from 'vue-chartjs';

ChartJS.register(
  Title,
  Tooltip,
  Legend,
  BarElement,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  ArcElement
);

const activeTab = ref<'time' | 'estimations'>('time');

const {
  loading,
  defaultDatePreset,
  chartTypes,
  xAxisOptions,
  yAxisOptions,
  stackingOptions,
  selectedChartType,
  selectedXAxis,
  selectedYAxis,
  selectedStacking,
  chartData,
  chartOptions,
  setDateRange,
} = useGraphing();
</script>
