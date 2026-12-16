<template>
  <div class="flex flex-wrap items-center justify-end gap-2 w-full">
    <AppButton
      variant="ghost"
      size="sm"
      :disabled="loading"
      @click="emit('stay-paused')"
    >
      Im Pausenmodus bleiben
    </AppButton>

    <AppButton
      v-if="showStopTimer"
      variant="danger"
      size="sm"
      :loading="loading && activeAction === 'stop-timer'"
      :disabled="loading && activeAction !== 'stop-timer'"
      @click="emit('stop-timer')"
    >
      Timer beenden
    </AppButton>

    <AppButton
      v-if="plan.canBookPaidBreak"
      variant="secondary"
      size="sm"
      title="Zählt als Arbeitszeit"
      :loading="loading && activeAction === 'resume-coffee'"
      :disabled="loading && activeAction !== 'resume-coffee'"
      @click="emit('resume-coffee')"
    >
      <Coffee
        v-if="plan.isCoffeeBreakRecommended"
        class="w-3.5 h-3.5 mr-1.5"
      />
      <Briefcase
        v-else
        class="w-3.5 h-3.5 mr-1.5"
      />
      {{ plan.isCoffeeBreakRecommended ? 'Als Kaffeepause beenden' : 'Als Arbeitspause beenden' }}
    </AppButton>

    <AppButton
      v-if="plan.canDowngradePaidPause"
      variant="secondary"
      size="sm"
      :loading="loading && activeAction === 'resume-unpaid'"
      :disabled="loading && activeAction !== 'resume-unpaid'"
      @click="emit('resume-unpaid')"
    >
      Als reguläre Pause beenden
    </AppButton>

    <AppButton
      variant="primary"
      size="sm"
      :loading="loading && activeAction === 'resume'"
      :disabled="loading && activeAction !== 'resume'"
      @click="emit('resume')"
    >
      Pause beenden &amp; weiterarbeiten
    </AppButton>
  </div>
</template>

<script setup lang="ts">
import { Briefcase, Coffee } from 'lucide-vue-next';
import AppButton from '../../../../shared/ui/AppButton.vue';
import type { AbsenceOptionPlan } from '../composables/awayPausePolicy';

defineProps<{
  plan: AbsenceOptionPlan;
  loading: boolean;
  activeAction: string | null;
  showStopTimer?: boolean;
}>();

const emit = defineEmits<{
  'stay-paused': [];
  resume: [];
  'resume-coffee': [];
  'resume-unpaid': [];
  'stop-timer': [];
}>();
</script>
