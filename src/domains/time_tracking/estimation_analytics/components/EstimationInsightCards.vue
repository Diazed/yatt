<template>
  <div
    v-if="insights.length > 0"
    class="space-y-2"
  >
    <div class="flex items-center gap-1.5 text-xs font-semibold text-text-muted uppercase tracking-wider">
      <Lightbulb class="w-3.5 h-3.5 text-primary" />
      <span>Erfahrungswerte & Muster</span>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
      <div
        v-for="insight in insights"
        :key="insight.id"
        :class="[
          'rounded-xl border p-3.5 flex items-start gap-3 transition-colors',
          TONE_STYLES[insight.tone].card,
        ]"
      >
        <div
          :class="[
            'w-8 h-8 rounded-lg flex items-center justify-center shrink-0',
            TONE_STYLES[insight.tone].iconBg,
          ]"
        >
          <component
            :is="ICON_MAP[insight.icon]"
            class="w-4 h-4"
          />
        </div>

        <div class="min-w-0 flex-1 space-y-0.5">
          <div class="flex items-center justify-between gap-2">
            <p class="text-xs font-semibold text-text-main truncate">
              {{ insight.title }}
            </p>
            <span
              v-if="insight.metric"
              :class="[
                'shrink-0 px-1.5 py-0.5 rounded-full text-[10px] font-semibold tabular-nums',
                TONE_STYLES[insight.tone].iconBg,
              ]"
            >
              {{ insight.metric }}
            </span>
          </div>
          <p class="text-xs text-text-muted leading-relaxed">
            {{ insight.description }}
          </p>
        </div>
      </div>
    </div>
  </div>

  <div
    v-else
    class="rounded-xl border border-border bg-surface-variant/30 px-4 py-3 flex items-center gap-2.5 text-xs text-text-muted"
  >
    <Lightbulb class="w-4 h-4 text-info shrink-0" />
    <span>Mindestens 2 analysierte Tasks erforderlich, um automatische Erfahrungswerte abzuleiten.</span>
  </div>
</template>

<script setup lang="ts">
import type { Component } from 'vue';
import { CheckCircle2, Lightbulb, TrendingDown, TrendingUp } from 'lucide-vue-next';
import type {
  EstimationInsight,
  InsightIconKind,
  InsightTone,
} from '../composables/estimationAnalyticsTypes';

defineProps<{
  insights: EstimationInsight[];
}>();

const ICON_MAP: Record<InsightIconKind, Component> = {
  check: CheckCircle2,
  up: TrendingUp,
  down: TrendingDown,
  bulb: Lightbulb,
};

const TONE_STYLES: Record<InsightTone, { card: string; iconBg: string }> = {
  success: {
    card: 'border-success/30 bg-success/8',
    iconBg: 'bg-success/15 text-success',
  },
  warning: {
    card: 'border-warning/30 bg-warning/8',
    iconBg: 'bg-warning/15 text-warning',
  },
  info: {
    card: 'border-info/30 bg-info/8',
    iconBg: 'bg-info/15 text-info',
  },
};
</script>
