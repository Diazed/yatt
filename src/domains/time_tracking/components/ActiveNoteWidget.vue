<template>
  <Transition
    enter-active-class="transition duration-200 ease-out"
    enter-from-class="transform translate-y-4 opacity-0"
    enter-to-class="transform translate-y-0 opacity-100"
    leave-active-class="transition duration-150 ease-in"
    leave-from-class="transform translate-y-0 opacity-100"
    leave-to-class="transform translate-y-4 opacity-0"
  >
    <div
      v-if="isVisible && !isNoteMinimized"
      class="fixed bottom-16 z-30 w-80 bg-surface border border-border rounded-xl shadow-2xl overflow-hidden flex flex-col transition-all duration-200"
      :style="{ left: widgetLeft }"
    >
      <!-- Header -->
      <div class="px-3.5 py-2 bg-surface-variant/80 border-b border-border text-text-main flex items-center justify-between select-none">
        <div class="flex items-center gap-2">
          <FileText class="w-3.5 h-3.5 text-primary shrink-0" />
          <span class="text-xs font-semibold tracking-wide">Notiz zur Tätigkeit</span>
        </div>
        <AppTooltip text="Minimieren">
          <button
            type="button"
            aria-label="Notiz minimieren"
            class="p-1 rounded text-text-muted hover:text-text-main hover:bg-surface-hover transition cursor-pointer"
            @click="isNoteMinimized = true"
          >
            <Minus class="w-3.5 h-3.5" />
          </button>
        </AppTooltip>
      </div>

      <!-- Body / Textarea -->
      <div class="p-3">
        <textarea
          v-model="currentNote"
          rows="3"
          placeholder="Notizen zur aktuellen Tätigkeit..."
          class="w-full text-xs text-text-main placeholder:text-text-muted bg-surface-variant border border-border rounded-lg p-2.5 outline-none focus:border-primary focus:ring-1 focus:ring-primary transition resize-none"
          @input="onNoteInput"
        />
      </div>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, computed } from 'vue';
import { getActiveTimelineEntry, updateTimeEntryNote } from '../api';
import type { TimelineEntryDto } from '../api';
import { useSettings } from '../../setting/composables/useSettings';
import * as E from 'fp-ts/Either';
import { useActiveNoteState } from '../composables/useActiveNoteState';
import { FileText, Minus } from 'lucide-vue-next';
import AppTooltip from '../../../shared/ui/AppTooltip.vue';

const props = defineProps<{
  drawerOpen?: boolean;
}>();

const widgetLeft = computed(() => {
  return props.drawerOpen ? '280px' : '88px';
});

const { settings, loadSettings } = useSettings();
const { isNoteMinimized } = useActiveNoteState();

const activeEntry = ref<TimelineEntryDto | null>(null);
const currentNote = ref('');
const isPaused = ref(false);

let debounceTimer: number | undefined;

const showActiveNoteWidget = computed(() => settings.value.show_active_note_widget === 'true');
const hideActiveNoteOnPause = computed(() => settings.value.hide_active_note_on_pause === 'true');

const isVisible = computed(() => {
  if (!showActiveNoteWidget.value) return false;
  if (!activeEntry.value) return false;
  if (isPaused.value && hideActiveNoteOnPause.value) return false;
  return true;
});

const loadActiveTimer = async () => {
  const result = await getActiveTimelineEntry()();
  if (E.isRight(result) && result.right) {
    activeEntry.value = result.right;
    currentNote.value = activeEntry.value.note || '';
    const activePause = activeEntry.value.pauses.find((p) => p.end_time === null);
    isPaused.value = activePause !== undefined;
  } else {
    activeEntry.value = null;
    isPaused.value = false;
    currentNote.value = '';
  }
};

const onNoteInput = () => {
  if (!activeEntry.value) return;

  if (debounceTimer) {
    window.clearTimeout(debounceTimer);
  }

  debounceTimer = window.setTimeout(async () => {
    if (activeEntry.value) {
      await updateTimeEntryNote(activeEntry.value.id, currentNote.value)();
      window.dispatchEvent(new Event('timeline-updated'));
    }
  }, 1000);
};

onMounted(async () => {
  await loadSettings();
  loadActiveTimer();
  window.addEventListener('timer-started', loadActiveTimer);
  window.addEventListener('timer-stopped', loadActiveTimer);
  window.addEventListener('timer-updated', loadActiveTimer);
});

onUnmounted(() => {
  if (debounceTimer) {
    window.clearTimeout(debounceTimer);
  }
  window.removeEventListener('timer-started', loadActiveTimer);
  window.removeEventListener('timer-stopped', loadActiveTimer);
  window.removeEventListener('timer-updated', loadActiveTimer);
});
</script>
