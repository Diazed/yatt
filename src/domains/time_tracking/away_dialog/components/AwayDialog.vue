<template>
  <AppDialog
    :open="show"
    :title="dialogTitle"
    max-width="lg"
    priority="urgent"
    @update:open="(val) => { if (!val) ignore(); }"
  >
    <template #header-prefix>
      <PauseCircle
        v-if="plan.mode === 'paused'"
        class="w-3.5 h-3.5 text-primary shrink-0"
      />
      <Clock
        v-else
        class="w-3.5 h-3.5 text-warning shrink-0"
      />
    </template>

    <div class="space-y-4">
      <AbsenceHeroCard
        :mode="plan.mode"
        :is-short-break="plan.isShortBreak"
        :headline="heroHeadline"
        :subtitle="heroSubtitle"
        :activity-name="activeActivityName"
        :time-range-label="timeRangeLabel"
        icon="clock"
      />

      <div
        v-if="plan.mode === 'running'"
        class="pt-3 border-t border-border/60"
      >
        <activity-autocomplete
          v-model="selectedOtherActivity"
          label="Optional auf andere Tätigkeit buchen"
          clearable
        />
      </div>
    </div>

    <template #footer>
      <PausedReturnActions
        v-if="plan.mode === 'paused'"
        :plan="plan"
        :loading="loading"
        :active-action="activeAction"
        @stay-paused="stayPaused"
        @resume="resumeFromPause()"
        @resume-coffee="resumeFromPause(true)"
        @resume-unpaid="resumeFromPause(false)"
      />

      <div
        v-else
        class="flex flex-wrap items-center justify-end gap-2 w-full"
      >
        <AppButton
          variant="ghost"
          size="sm"
          :disabled="loading"
          @click="ignore"
        >
          Weiter als Arbeitszeit
        </AppButton>
        <AppButton
          v-if="plan.canBookPaidBreak"
          variant="secondary"
          size="sm"
          title="Zählt als Arbeitszeit"
          :loading="loading && activeAction === 'coffee'"
          :disabled="loading && activeAction !== 'coffee'"
          @click="bookAsPause(true)"
        >
          <Coffee
            v-if="plan.isCoffeeBreakRecommended"
            class="w-3.5 h-3.5 mr-1.5"
          />
          <Briefcase
            v-else
            class="w-3.5 h-3.5 mr-1.5"
          />
          {{ plan.isCoffeeBreakRecommended ? 'Als Kaffeepause buchen' : 'Als Arbeitspause buchen' }}
        </AppButton>
        <AppButton
          variant="secondary"
          size="sm"
          :loading="loading && activeAction === 'pause'"
          :disabled="loading && activeAction !== 'pause'"
          @click="bookAsPause(false)"
        >
          Als Pause buchen
        </AppButton>
        <AppButton
          variant="primary"
          size="sm"
          :loading="loading && activeAction === 'other'"
          :disabled="!selectedOtherActivity || (loading && activeAction !== 'other')"
          @click="bookToOtherActivity"
        >
          Auf Tätigkeit buchen
        </AppButton>
      </div>
    </template>
  </AppDialog>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { Briefcase, Clock, Coffee, PauseCircle } from 'lucide-vue-next';
import AppDialog from '../../../../shared/ui/AppDialog.vue';
import AppButton from '../../../../shared/ui/AppButton.vue';
import ActivityAutocomplete from '../../../activity/autocomplete/components/ActivityAutocomplete.vue';
import { useSettings } from '../../../setting/composables/useSettings';
import { formatDurationDisplay } from '../../composables/timeDurationHelpers';
import { formatAbsenceTimeRange } from '../composables/awayPausePolicy';
import { useAwayDialog } from '../composables/useAwayDialog';
import AbsenceHeroCard from './AbsenceHeroCard.vue';
import PausedReturnActions from './PausedReturnActions.vue';

const { settings } = useSettings();
const {
  show,
  activeActivityName,
  openPause,
  loading,
  activeAction,
  selectedOtherActivity,
  awayStartTime,
  awayEndTime,
  plan,
  open,
  ignore,
  stayPaused,
  bookAsPause,
  bookToOtherActivity,
  resumeFromPause,
} = useAwayDialog();

const dialogTitle = computed(() =>
  plan.value.mode === 'paused' ? 'Willkommen zurück · Pause aktiv' : 'Abwesenheit erkannt'
);

const formattedDuration = computed(() =>
  formatDurationDisplay(
    plan.value.effectiveDurationSeconds,
    settings.value.show_seconds === 'true'
  )
);

const heroHeadline = computed(() =>
  plan.value.mode === 'paused'
    ? `${formattedDuration.value} pausiert`
    : `${formattedDuration.value} inaktiv`
);

const heroSubtitle = computed(() =>
  plan.value.mode === 'paused'
    ? 'Dein Timer befindet sich im Pausenmodus. Möchtest du die Pause beenden und weiterarbeiten?'
    : 'Soll diese Zeit als Pause gebucht, weitergezählt oder auf eine andere Tätigkeit umgebucht werden?'
);

const timeRangeLabel = computed(() =>
  formatAbsenceTimeRange({
    mode: plan.value.mode,
    openPause: openPause.value,
    startTime: awayStartTime.value,
    endTime: awayEndTime.value,
    showSeconds: settings.value.show_seconds === 'true',
  })
);

defineExpose({
  open,
  isOpen: show,
});
</script>
