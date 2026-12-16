<template>
  <AppDialog
    :open="isOpen"
    max-width="lg"
    title="Meeting steht an"
    persistent
    priority="urgent"
    @update:open="isOpen = $event"
  >
    <template #header-prefix>
      <CalendarClock class="w-3.5 h-3.5 text-primary shrink-0" />
    </template>

    <div class="space-y-4">
      <div class="flex items-start gap-3.5">
        <div class="w-10 h-10 rounded-xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center shrink-0">
          <CalendarClock class="w-5 h-5" />
        </div>
        <div class="min-w-0 space-y-1.5">
          <h3 class="text-base font-semibold text-text-main truncate">
            {{ currentMeeting?.name }}
          </h3>
          <div class="flex flex-wrap items-center gap-2 text-xs text-text-muted">
            <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-surface-variant/60 border border-border/70 font-mono tabular-nums text-text-main">
              <Clock class="w-3 h-3 text-primary" />
              {{ currentMeeting?.start_time }} Uhr
            </span>
            <span
              v-if="currentMeeting?.estimated_duration"
              class="inline-flex items-center px-2 py-0.5 rounded-md bg-surface-variant/60 border border-border/70 tabular-nums"
            >
              {{ currentMeeting.estimated_duration }} Min.
            </span>
          </div>
        </div>
      </div>

      <!-- Nachtragen Section -->
      <div
        v-if="isPastEnd"
        class="p-4 rounded-xl border border-border/80 bg-surface-variant/30 space-y-3"
      >
        <div class="flex items-center gap-2 text-xs font-semibold text-text-main">
          <History class="w-3.5 h-3.5 text-primary" />
          <span>Meeting nachträglich erfassen</span>
        </div>
        <p class="text-xs text-text-muted leading-relaxed">
          Die geplante Zeit ist bereits verstrichen. Du kannst das Meeting direkt als abgeschlossen eintragen.
        </p>

        <div class="grid grid-cols-2 gap-3">
          <AppTimePicker
            v-model="retroStartTime"
            label="Startzeit"
          />
          <AppInput
            v-model.number="retroDuration"
            label="Dauer"
            suffix="Min."
            type="number"
          />
        </div>

        <AppButton
          variant="secondary"
          size="sm"
          class="w-full"
          @click="logRetroactivelyCustom"
        >
          Nachtragen
        </AppButton>
      </div>
    </div>

    <template #footer>
      <div class="flex items-center justify-between gap-2 w-full flex-wrap">
        <AppButton
          variant="ghost"
          size="sm"
          @click="dismiss"
        >
          Abgesagt
        </AppButton>

        <div class="flex items-center gap-2 flex-wrap">
          <AppButton
            v-if="isPastStart"
            variant="secondary"
            size="sm"
            @click="startRetroactive"
          >
            <span>Schon dabei</span>
            <span class="px-1.5 py-0.5 rounded bg-surface border border-border/70 text-[11px] font-mono tabular-nums text-text-muted">
              {{ currentMeeting?.start_time }}
            </span>
          </AppButton>

          <AppButton
            variant="primary"
            size="sm"
            @click="startNow"
          >
            <span>Jetzt starten</span>
            <span class="px-1.5 py-0.5 rounded bg-white/20 text-[11px] font-mono tabular-nums">
              {{ currentTimeString }}
            </span>
          </AppButton>
        </div>
      </div>
    </template>
  </AppDialog>
</template>

<script setup lang="ts">
import { computed, ref, onMounted, onUnmounted, watch } from 'vue';
import { CalendarClock, Clock, History } from 'lucide-vue-next';
import AppDialog from '../../../../shared/ui/AppDialog.vue';
import AppButton from '../../../../shared/ui/AppButton.vue';
import AppInput from '../../../../shared/ui/AppInput.vue';
import AppTimePicker from '../../../../shared/ui/AppTimePicker.vue';
import { useMeetingStore } from '../../store';
import { useMeetingTimeTracking } from '../../composables/useMeetingTimeTracking';

const meetingStore = useMeetingStore();
const now = ref(new Date());
let timerId: number | null = null;
const { startMeetingEntry, logMeetingRetroactively } = useMeetingTimeTracking();

const currentMeeting = computed(() => {
  return meetingStore.triggeredMeetings.value.length > 0
    ? meetingStore.triggeredMeetings.value[0]
    : null;
});

const isOpen = computed({
  get: () => !!currentMeeting.value,
  set: (val) => {
    if (!val && currentMeeting.value) {
      dismiss();
    }
  },
});

const retroStartTime = ref('');
const retroDuration = ref<number>(0);

watch(currentMeeting, (meeting) => {
  if (meeting) {
    retroStartTime.value = meeting.start_time;
    retroDuration.value = meeting.estimated_duration || 0;
    now.value = new Date();
  }
});

const isPastStart = computed(() => {
  if (!currentMeeting.value) return false;
  const [h, m] = currentMeeting.value.start_time.split(':').map(Number);
  const startMs = h * 60 + m;
  const currentMs = now.value.getHours() * 60 + now.value.getMinutes();
  return currentMs > startMs;
});

const isPastEnd = computed(() => {
  if (!currentMeeting.value || !currentMeeting.value.estimated_duration) return false;
  const [h, m] = currentMeeting.value.start_time.split(':').map(Number);
  const startMs = h * 60 + m;
  const endMs = startMs + currentMeeting.value.estimated_duration;
  const currentMs = now.value.getHours() * 60 + now.value.getMinutes();
  return currentMs >= endMs;
});

const currentTimeString = computed(() => {
  const h = now.value.getHours().toString().padStart(2, '0');
  const m = now.value.getMinutes().toString().padStart(2, '0');
  return `${h}:${m}`;
});

onMounted(() => {
  timerId = window.setInterval(() => {
    now.value = new Date();
  }, 10000);
});

onUnmounted(() => {
  if (timerId) window.clearInterval(timerId);
});

const startNow = async () => {
  if (!currentMeeting.value) return;
  const meeting = currentMeeting.value;

  await startMeetingEntry(meeting);
  meetingStore.removeTriggeredMeeting(meeting.id);
};

const startRetroactive = async () => {
  if (!currentMeeting.value) return;
  const meeting = currentMeeting.value;

  const [hours, minutes] = meeting.start_time.split(':').map(Number);
  const startTime = new Date(now.value);
  startTime.setHours(hours, minutes, 0, 0);

  await startMeetingEntry(meeting, startTime);
  meetingStore.removeTriggeredMeeting(meeting.id);
};

const logRetroactivelyCustom = async () => {
  if (!currentMeeting.value) return;
  const meeting = currentMeeting.value;

  const [hours, minutes] = retroStartTime.value.split(':').map(Number);
  const startTime = new Date(now.value);
  startTime.setHours(hours, minutes, 0, 0);

  await logMeetingRetroactively(meeting, startTime, retroDuration.value);
  meetingStore.removeTriggeredMeeting(meeting.id);
};

const dismiss = () => {
  if (!currentMeeting.value) return;
  meetingStore.removeTriggeredMeeting(currentMeeting.value.id);
};
</script>
