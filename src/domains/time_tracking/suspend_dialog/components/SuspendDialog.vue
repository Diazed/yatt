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
      <Moon
        v-else
        class="w-3.5 h-3.5 text-warning shrink-0"
      />
    </template>

    <AbsenceHeroCard
      :mode="plan.mode"
      :is-short-break="plan.isShortBreak"
      :headline="heroHeadline"
      :subtitle="heroSubtitle"
      :activity-name="activeActivityName"
      :time-range-label="timeRangeLabel"
      icon="moon"
    />

    <template #footer>
      <PausedReturnActions
        v-if="plan.mode === 'paused'"
        :plan="plan"
        :loading="loading"
        :active-action="activeAction"
        show-stop-timer
        @stay-paused="stayPaused"
        @stop-timer="stopWhilePaused"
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
          Ignorieren
        </AppButton>
        <AppButton
          variant="secondary"
          size="sm"
          :loading="loading && activeAction === 'stop'"
          :disabled="loading && activeAction !== 'stop'"
          @click="stopAtSuspend"
        >
          Nicht als Arbeitszeit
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
          variant="primary"
          size="sm"
          :loading="loading && activeAction === 'pause'"
          :disabled="loading && activeAction !== 'pause'"
          @click="bookAsPause(false)"
        >
          Als Pause buchen
        </AppButton>
      </div>
    </template>
  </AppDialog>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { Briefcase, Coffee, Moon, PauseCircle } from 'lucide-vue-next';
import AppDialog from '../../../../shared/ui/AppDialog.vue';
import AppButton from '../../../../shared/ui/AppButton.vue';
import { useSettings } from '../../../setting/composables/useSettings';
import { formatDurationDisplay } from '../../composables/timeDurationHelpers';
import { formatAbsenceTimeRange } from '../../away_dialog/composables/awayPausePolicy';
import { useSuspendDialog } from '../composables/useSuspendDialog';
import AbsenceHeroCard from '../../away_dialog/components/AbsenceHeroCard.vue';
import PausedReturnActions from '../../away_dialog/components/PausedReturnActions.vue';

const { settings } = useSettings();
const showSeconds = computed(() => settings.value.show_seconds === 'true');

const {
  show,
  activeActivityName,
  openPause,
  loading,
  activeAction,
  suspendStartTime,
  suspendEndTime,
  plan,
  open,
  ignore,
  stayPaused,
  bookAsPause,
  stopAtSuspend,
  resumeFromPause,
  stopWhilePaused,
} = useSuspendDialog();

const timeRangeLabel = computed(() =>
  formatAbsenceTimeRange({
    mode: plan.value.mode,
    openPause: openPause.value,
    startTime: suspendStartTime.value,
    endTime: suspendEndTime.value,
    showSeconds: showSeconds.value,
    withSuffix: true,
  })
);

const formattedDuration = computed(() =>
  formatDurationDisplay(plan.value.effectiveDurationSeconds, showSeconds.value)
);

const dialogTitle = computed(() =>
  plan.value.mode === 'paused' ? 'Ruhezustand · Pause aktiv' : 'Ruhezustand erkannt'
);

const heroHeadline = computed(() =>
  plan.value.mode === 'paused'
    ? `${formattedDuration.value} Gesamtpause`
    : `${formattedDuration.value} Ausfallzeit`
);

const heroSubtitle = computed(() => {
  if (plan.value.mode === 'paused') {
    return `Der Timer ist für ${activeActivityName.value} weiterhin pausiert.`;
  }
  return `Der PC war ausgeschaltet oder im Ruhezustand, während ${activeActivityName.value} lief.`;
});

defineExpose({ open, isOpen: show });
</script>
