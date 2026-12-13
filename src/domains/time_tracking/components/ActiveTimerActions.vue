<template>
  <div class="justify-self-end flex items-center gap-2 shrink-0">
    <AppTooltip
      v-if="ongoingMeeting"
      :text="returnTooltip"
    >
      <AppButton
        variant="secondary"
        size="sm"
        class="h-8 text-primary hover:bg-primary/10 border-primary/30"
        :loading="returningFromMeeting"
        :disabled="returningFromMeeting"
        aria-label="Zurück zur vorherigen Tätigkeit"
        @click="returnToPrevious"
      >
        <CornerUpLeft
          v-if="!returningFromMeeting"
          class="w-3.5 h-3.5 md:mr-1"
        />
        <span class="hidden md:inline">Zurück</span>
      </AppButton>
    </AppTooltip>

    <AppTooltip
      v-if="activeEntry.todo_id"
      text="Aktives Todo als erledigt markieren"
    >
      <AppButton
        variant="secondary"
        size="sm"
        class="h-8 text-success hover:bg-success/10 border-success/30"
        aria-label="Erledigt"
        @click="$emit('complete-todo')"
      >
        <Check class="w-3.5 h-3.5 md:mr-1" />
        <span class="hidden md:inline">Erledigt</span>
      </AppButton>
    </AppTooltip>

    <AppTooltip
      v-if="isPomodoroEnabled"
      :text="
        isSessionActive
          ? 'Pomodoro-Session beenden · Timer läuft weiter'
          : 'Pomodoro-Session bei Bedarf starten'
      "
    >
      <AppButton
        variant="secondary"
        size="sm"
        :class="[
          'h-8',
          isSessionActive && 'border-primary/40 bg-primary/10 text-primary hover:bg-primary/15',
        ]"
        :aria-label="isSessionActive ? 'Pomodoro beenden' : 'Pomodoro starten'"
        @click="isSessionActive ? stopPomodoroSession() : startPomodoroSession()"
      >
        <Timer class="w-3.5 h-3.5 lg:mr-1" />
        <span class="hidden lg:inline">Pomodoro</span>
      </AppButton>
    </AppTooltip>

    <AppTooltip :text="isPaused ? 'Timer fortsetzen' : 'Timer pausieren'">
      <AppButton
        :variant="isPaused ? 'primary' : 'secondary'"
        size="sm"
        class="h-8"
        :aria-label="isPaused ? 'Fortsetzen' : 'Pause'"
        @click="$emit('toggle-pause')"
      >
        <Play
          v-if="isPaused"
          class="w-3.5 h-3.5 md:mr-1"
        />
        <PauseIcon
          v-else
          class="w-3.5 h-3.5 md:mr-1"
        />
        <span class="hidden md:inline">{{ isPaused ? 'Fortsetzen' : 'Pause' }}</span>
      </AppButton>
    </AppTooltip>

    <AppTooltip text="Timer beenden">
      <AppButton
        variant="danger"
        size="sm"
        class="h-8"
        aria-label="Beenden"
        @click="$emit('stop-timer')"
      >
        <Square class="w-3.5 h-3.5 md:mr-1" />
        <span class="hidden md:inline">Beenden</span>
      </AppButton>
    </AppTooltip>
  </div>
</template>

<script setup lang="ts">
import { toRef } from 'vue';
import {
  Check,
  CornerUpLeft,
  Play,
  Pause as PauseIcon,
  Square,
  Timer,
} from 'lucide-vue-next';
import AppButton from '../../../shared/ui/AppButton.vue';
import AppTooltip from '../../../shared/ui/AppTooltip.vue';
import type { TimelineEntryDto } from '../api';
import { useActiveMeetingReturn } from '../composables/useActiveMeetingReturn';
import { usePomodoroControls } from '../pomodoro/composables/usePomodoroTimer';

const props = defineProps<{
  activeEntry: TimelineEntryDto;
  isPaused: boolean;
}>();

defineEmits<{
  (e: 'complete-todo'): void;
  (e: 'toggle-pause'): void;
  (e: 'stop-timer'): void;
}>();

const { ongoingMeeting, returnTooltip, returningFromMeeting, returnToPrevious } =
  useActiveMeetingReturn(toRef(props, 'activeEntry'));
const { isPomodoroEnabled, isSessionActive, startPomodoroSession, stopPomodoroSession } =
  usePomodoroControls();
</script>
