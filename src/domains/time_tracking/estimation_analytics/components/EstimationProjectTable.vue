<template>
  <div class="grid grid-cols-1 xl:grid-cols-2 gap-4">
    <AppCard padding="none">
      <template #header>
        <div class="flex items-center justify-between w-full gap-2">
          <h3 class="font-semibold text-text-main text-sm">
            Genauigkeit nach Projekt
          </h3>
          <span class="text-xs text-text-muted">{{ projects.length }} Projekte</span>
        </div>
      </template>

      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse text-xs">
          <thead>
            <tr class="border-b border-border bg-surface-variant/40 text-text-muted">
              <th class="py-2.5 px-4 font-semibold">
                Projekt
              </th>
              <th class="py-2.5 px-3 font-semibold">
                Trefferquote
              </th>
              <th class="py-2.5 px-3 font-semibold text-right">
                Median
              </th>
              <th class="py-2.5 px-4 font-semibold text-right">
                Tendenz
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-border/60">
            <tr
              v-for="proj in projects"
              :key="proj.projectId"
              class="hover:bg-surface-hover/50 transition-colors"
            >
              <td class="py-2.5 px-4">
                <p
                  class="font-medium text-text-main truncate max-w-[180px]"
                  :title="proj.projectName"
                >
                  {{ proj.projectName }}
                </p>
                <p class="text-[11px] text-text-muted">
                  {{ proj.count }} {{ proj.count === 1 ? 'Task' : 'Tasks' }}
                </p>
              </td>
              <td class="py-2.5 px-3">
                <div class="flex items-center gap-2 min-w-[110px]">
                  <div class="flex-1 h-1.5 rounded-full bg-surface-variant overflow-hidden">
                    <div
                      class="h-full rounded-full transition-all"
                      :class="TENDENCY_META[proj.tendency].barClass"
                      :style="{ width: `${Math.round(proj.withinPercent)}%` }"
                    />
                  </div>
                  <span class="font-medium text-text-main tabular-nums w-9 text-right">
                    {{ Math.round(proj.withinPercent) }} %
                  </span>
                </div>
              </td>
              <td
                class="py-2.5 px-3 text-right font-medium tabular-nums"
                :class="TENDENCY_META[proj.tendency].textClass"
              >
                {{ formatSignedPercent(proj.medianDeviationPercent) }}
              </td>
              <td class="py-2.5 px-4 text-right">
                <span
                  class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium"
                  :class="TENDENCY_META[proj.tendency].badgeClass"
                >
                  {{ TENDENCY_META[proj.tendency].label }}
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </AppCard>

    <AppCard padding="none">
      <template #header>
        <div class="flex items-center justify-between w-full gap-2">
          <div class="flex items-center gap-2">
            <h3 class="font-semibold text-text-main text-sm">
              Größte Abweichungen
            </h3>
            <span class="px-1.5 py-0.5 rounded-md bg-surface-variant text-[11px] font-medium text-text-muted">
              Top 8
            </span>
          </div>
          <span class="text-xs text-text-muted">Geschätzt → Tatsächlich</span>
        </div>
      </template>

      <div class="divide-y divide-border/60">
        <div
          v-for="task in topDeviations"
          :key="task.id"
          class="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-surface-hover/50 transition-colors"
        >
          <div class="min-w-0 flex-1">
            <p
              class="text-xs font-medium text-text-main truncate"
              :title="task.title"
            >
              {{ task.title }}
            </p>
            <p class="text-[11px] text-text-muted truncate">
              {{ task.projectName }}
            </p>
          </div>

          <div class="flex items-center gap-3 shrink-0">
            <span class="text-xs text-text-muted tabular-nums">
              {{ formatDurationCompact(task.estimatedSeconds) }} → {{ formatDurationCompact(task.actualSeconds) }}
            </span>
            <span
              class="inline-flex items-center justify-end min-w-[56px] px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums"
              :class="TENDENCY_META[task.tendency].badgeClass"
            >
              {{ formatSignedPercent(task.deviationPercent) }}
            </span>
          </div>
        </div>
      </div>
    </AppCard>
  </div>
</template>

<script setup lang="ts">
import AppCard from '../../../../shared/ui/AppCard.vue';
import type {
  AnalyzedTask,
  EstimationTendency,
  ProjectEstimationStat,
} from '../composables/estimationAnalyticsTypes';
import {
  formatSignedPercent,
} from '../composables/estimationAnalyticsHelpers';

defineProps<{
  projects: ProjectEstimationStat[];
  topDeviations: AnalyzedTask[];
}>();

const formatDurationCompact = (seconds: number): string => {
  const totalMins = Math.round(seconds / 60);
  if (totalMins < 1) return '< 1m';
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
};

const TENDENCY_META: Record<
  EstimationTendency,
  { label: string; badgeClass: string; textClass: string; barClass: string }
> = {
  under: {
    label: 'Zu kurz',
    badgeClass: 'bg-warning/15 text-warning',
    textClass: 'text-warning',
    barClass: 'bg-warning',
  },
  accurate: {
    label: 'Im Rahmen',
    badgeClass: 'bg-success/15 text-success',
    textClass: 'text-success',
    barClass: 'bg-success',
  },
  over: {
    label: 'Zu lang',
    badgeClass: 'bg-info/15 text-info',
    textClass: 'text-info',
    barClass: 'bg-info',
  },
};
</script>
