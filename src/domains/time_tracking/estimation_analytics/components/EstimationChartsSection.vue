<template>
  <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
    <AppCard
      padding="md"
      class="lg:col-span-2"
    >
      <template #header>
        <div class="flex items-center justify-between w-full gap-2">
          <h3 class="font-semibold text-text-main text-sm">
            Geschätzt vs. Tatsächlich nach Größe
          </h3>
          <span class="text-xs text-text-muted">Summe in Stunden</span>
        </div>
      </template>

      <div class="relative h-72 w-full">
        <Bar
          :data="barChartData"
          :options="barChartOptions"
        />
      </div>
    </AppCard>

    <AppCard
      padding="md"
      class="lg:col-span-1"
    >
      <template #header>
        <div class="flex items-center justify-between w-full gap-2">
          <h3 class="font-semibold text-text-main text-sm">
            Verteilung der Schätzungen
          </h3>
          <span class="text-xs text-text-muted">{{ toleranceBadge }}</span>
        </div>
      </template>

      <div class="relative h-72 w-full">
        <Doughnut
          :data="doughnutChartData"
          :options="doughnutChartOptions"
        />
      </div>
    </AppCard>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Title,
  Tooltip,
} from 'chart.js';
import { Bar, Doughnut } from 'vue-chartjs';
import AppCard from '../../../../shared/ui/AppCard.vue';
import type {
  EstimationSummary,
  SizeBucketStat,
  TolerancePercent,
} from '../composables/estimationAnalyticsTypes';

ChartJS.register(Title, Tooltip, Legend, BarElement, CategoryScale, LinearScale, ArcElement);

const props = defineProps<{
  sizeBuckets: SizeBucketStat[];
  summary: EstimationSummary;
  tolerancePercent: TolerancePercent;
}>();

const TICK_COLOR = '#94a3b8';
const GRID_COLOR = 'rgba(148, 163, 184, 0.14)';

const toleranceBadge = computed(() =>
  props.tolerancePercent === 0 ? 'Exakt ≤ Schätzung' : `±${props.tolerancePercent} %`
);

const barChartData = computed(() => ({
  labels: props.sizeBuckets.map((b) => b.label),
  datasets: [
    {
      label: 'Geschätzt',
      backgroundColor: '#3b82f6',
      borderRadius: 6,
      data: props.sizeBuckets.map((b) => b.estimatedHours),
    },
    {
      label: 'Tatsächlich',
      backgroundColor: '#f59e0b',
      borderRadius: 6,
      data: props.sizeBuckets.map((b) => b.actualHours),
    },
  ],
}));

const doughnutChartData = computed(() => ({
  labels: ['Zu kurz geschätzt', 'Im Rahmen', 'Zu lang geschätzt'],
  datasets: [
    {
      data: [
        props.summary.underestimatedCount,
        props.summary.onTargetCount,
        props.summary.overestimatedCount,
      ],
      backgroundColor: ['#ef4444', '#10b981', '#3b82f6'],
      borderWidth: 0,
    },
  ],
}));

const barChartOptions = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: {
      display: true,
      labels: { color: TICK_COLOR, usePointStyle: true, padding: 14 },
    },
    tooltip: {
      padding: 10,
      cornerRadius: 8,
      callbacks: {
        label: (ctx: { dataset: { label?: string }; parsed: { y: number | null } }) =>
          `${ctx.dataset.label || ''}: ${ctx.parsed.y ?? 0} h`,
      },
    },
  },
  scales: {
    x: {
      grid: { display: false },
      ticks: { color: TICK_COLOR },
      border: { display: false },
    },
    y: {
      beginAtZero: true,
      grid: { color: GRID_COLOR },
      ticks: { color: TICK_COLOR },
      border: { display: false },
      title: { display: true, text: 'Stunden', color: TICK_COLOR },
    },
  },
};

const doughnutChartOptions = {
  responsive: true,
  maintainAspectRatio: false,
  cutout: '62%',
  plugins: {
    legend: {
      display: true,
      position: 'bottom' as const,
      labels: { color: TICK_COLOR, usePointStyle: true, padding: 14 },
    },
    tooltip: {
      padding: 10,
      cornerRadius: 8,
      callbacks: {
        label: (ctx: { label?: string; parsed: number }) =>
          `${ctx.label || ''}: ${ctx.parsed} Tasks`,
      },
    },
  },
};
</script>
