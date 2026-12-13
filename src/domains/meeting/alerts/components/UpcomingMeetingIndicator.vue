<template>
  <Transition
    enter-active-class="transition duration-200 ease-out"
    enter-from-class="transform -translate-y-1.5 scale-95 opacity-0"
    enter-to-class="transform translate-y-0 scale-100 opacity-100"
    leave-active-class="transition duration-150 ease-in"
    leave-from-class="transform translate-y-0 scale-100 opacity-100"
    leave-to-class="transform -translate-y-1.5 scale-95 opacity-0"
  >
    <div
      v-if="visibleMeeting"
      :class="[
        'relative h-9 max-w-[380px] rounded-full overflow-hidden flex items-center transition-all duration-200 upcoming-meeting-glass',
        isUrgent ? 'upcoming-meeting-glass-urgent' : '',
      ]"
      @mouseenter="isHovering = true"
      @mouseleave="isHovering = false"
    >
      <!-- Pill Content (shown when not hovered) -->
      <div
        v-if="!isHovering"
        class="h-full px-3.5 flex items-center justify-center gap-2 text-xs font-medium truncate select-none"
      >
        <span
          v-if="isUrgent"
          class="relative flex h-2 w-2 shrink-0"
        >
          <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-warning opacity-75" />
          <span class="relative inline-flex rounded-full h-2 w-2 bg-warning" />
        </span>
        <CalendarClock
          v-else
          class="w-3.5 h-3.5 text-primary shrink-0"
        />

        <span class="truncate">
          In <strong class="font-semibold">{{ formattedRemaining }}</strong> fängt <strong class="font-semibold">{{ visibleMeeting.name }}</strong> an
        </span>
      </div>

      <!-- Pill Actions (shown when hovered) -->
      <div
        v-else
        class="h-full px-1.5 flex items-center gap-1.5 select-none"
      >
        <span class="text-xs font-medium text-text-muted truncate max-w-[140px] pl-2 pr-0.5">
          {{ visibleMeeting.name }}
        </span>

        <button
          type="button"
          class="h-7 px-2.5 rounded-full upcoming-meeting-chip-dismiss font-medium text-xs transition-all duration-200 flex items-center gap-1 shrink-0 cursor-pointer"
          @click.stop="dismissEarly"
        >
          <X class="w-3.5 h-3.5 shrink-0" />
          <span>Abgesagt</span>
        </button>

        <button
          type="button"
          class="h-7 px-2.5 rounded-full upcoming-meeting-chip-start font-medium text-xs transition-all duration-200 flex items-center gap-1 shrink-0 cursor-pointer"
          @click.stop="startEarly"
        >
          <Play class="w-3 h-3 shrink-0 fill-current" />
          <span>Starten</span>
        </button>
      </div>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { CalendarClock, Play, X } from 'lucide-vue-next';
import { useMeetingStore } from '../../store';
import { useUpcomingMeetings } from '../../composables/useUpcomingMeetings';
import { useMeetingTimeTracking } from '../../composables/useMeetingTimeTracking';
import './upcomingMeetingGlass.css';

const meetingStore = useMeetingStore();
const isHovering = ref(false);

const { visibleMeeting, isUrgent, formattedRemaining } = useUpcomingMeetings();
const { startMeetingEntry } = useMeetingTimeTracking();

const dismissEarly = () => {
  if (visibleMeeting.value) {
    meetingStore.markMeetingHandledToday(visibleMeeting.value.id);
    isHovering.value = false;
  }
};

const startEarly = async () => {
  if (!visibleMeeting.value) return;
  const meeting = visibleMeeting.value;

  await startMeetingEntry(meeting);
  meetingStore.markMeetingHandledToday(meeting.id);
  isHovering.value = false;
};
</script>
