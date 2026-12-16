<template>
  <AppDialog
    :open="isOpen"
    max-width="md"
    title="Meeting beendet?"
    persistent
    priority="urgent"
    @update:open="isOpen = $event"
  >
    <template #header-prefix>
      <Clock class="w-3.5 h-3.5 text-warning shrink-0" />
    </template>

    <div class="space-y-4">
      <div class="flex items-start gap-3.5">
        <div class="w-10 h-10 rounded-xl bg-warning/10 text-warning border border-warning/20 flex items-center justify-center shrink-0">
          <Clock class="w-5 h-5" />
        </div>
        <div class="min-w-0 space-y-1">
          <h3 class="text-base font-semibold text-text-main truncate">
            {{ currentOvertimeMeeting?.name }}
          </h3>
          <p class="text-xs text-text-muted leading-relaxed">
            Die geplante Dauer für dieses Meeting ist abgelaufen. Läuft es noch oder kann es abgeschlossen werden?
          </p>
        </div>
      </div>

      <!-- Custom End Time Form -->
      <div
        v-if="showCustomEnd"
        class="p-4 rounded-xl border border-border/80 bg-surface-variant/30 space-y-3"
      >
        <span class="text-xs font-semibold text-text-main block">
          Wann war das Meeting zu Ende?
        </span>
        <AppTimePicker
          v-model="customEndTime"
          label="Endzeit"
        />
        <AppButton
          variant="primary"
          size="sm"
          class="w-full"
          @click="stopAtCustomTime"
        >
          Meeting abschließen
        </AppButton>
      </div>
    </div>

    <template #footer>
      <div class="flex items-center justify-between gap-2 w-full flex-wrap">
        <AppButton
          variant="ghost"
          size="sm"
          @click="ignoreOvertime"
        >
          Läuft noch
        </AppButton>

        <div class="flex items-center gap-2">
          <AppButton
            v-if="!showCustomEnd"
            variant="secondary"
            size="sm"
            @click="showCustomEnd = true"
          >
            War schon zu Ende...
          </AppButton>

          <AppButton
            variant="primary"
            size="sm"
            @click="stopNow"
          >
            Jetzt vorbei
          </AppButton>
        </div>
      </div>
    </template>
  </AppDialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { Clock } from 'lucide-vue-next';
import AppDialog from '../../../../shared/ui/AppDialog.vue';
import AppButton from '../../../../shared/ui/AppButton.vue';
import AppTimePicker from '../../../../shared/ui/AppTimePicker.vue';
import { useMeetingStore } from '../../store';
import { useMeetingTimeTracking } from '../../composables/useMeetingTimeTracking';

const meetingStore = useMeetingStore();
const { stopMeetingAndResumePrevious } = useMeetingTimeTracking();

const currentOvertimeMeeting = computed(() => {
  return meetingStore.overtimeMeetings.value.length > 0
    ? meetingStore.overtimeMeetings.value[0]
    : null;
});

const isOpen = computed({
  get: () => !!currentOvertimeMeeting.value,
  set: (val) => {
    if (!val && currentOvertimeMeeting.value) {
      ignoreOvertime();
    }
  },
});

const showCustomEnd = ref(false);
const customEndTime = ref('');

watch(currentOvertimeMeeting, (meeting) => {
  if (meeting) {
    showCustomEnd.value = false;
    const ongoing = meetingStore.ongoingMeetings.value.find(
      (m) => m.meeting.id === meeting.id
    );
    if (ongoing && meeting.estimated_duration) {
      const start = new Date(ongoing.startedAt);
      const endMs = start.getTime() + meeting.estimated_duration * 60000;
      const end = new Date(endMs);
      const h = end.getHours().toString().padStart(2, '0');
      const m = end.getMinutes().toString().padStart(2, '0');
      customEndTime.value = `${h}:${m}`;
    } else {
      customEndTime.value = '12:00';
    }
  }
});

const stopNow = async () => {
  if (!currentOvertimeMeeting.value) return;
  const meetingId = currentOvertimeMeeting.value.id;
  const activityId = currentOvertimeMeeting.value.activity_id;

  await stopMeetingAndResumePrevious(meetingId, activityId, new Date());

  meetingStore.removeOvertimeMeeting(meetingId);
  meetingStore.finishOngoingMeeting(meetingId);
};

const stopAtCustomTime = async () => {
  if (!currentOvertimeMeeting.value) return;
  const meetingId = currentOvertimeMeeting.value.id;
  const activityId = currentOvertimeMeeting.value.activity_id;

  const now = new Date();
  const [h, m] = customEndTime.value.split(':').map(Number);
  const endDate = new Date(now);
  endDate.setHours(h, m, 0, 0);

  await stopMeetingAndResumePrevious(meetingId, activityId, endDate);

  meetingStore.removeOvertimeMeeting(meetingId);
  meetingStore.finishOngoingMeeting(meetingId);
};

const ignoreOvertime = () => {
  if (!currentOvertimeMeeting.value) return;
  meetingStore.removeOvertimeMeeting(currentOvertimeMeeting.value.id);
};
</script>
