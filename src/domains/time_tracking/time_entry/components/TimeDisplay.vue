<template>
  <div class="flex flex-col items-end text-xs font-mono text-text-muted leading-tight pt-1 pr-3 select-none">
    <div>
      <span
        v-if="entry.end_time"
        class="text-text-main font-medium"
      >
        {{ formatTime(entry.end_time) }}
      </span>
      <span
        v-else
        class="text-primary font-sans font-semibold italic"
      >
        Läuft...
      </span>
    </div>
    <div class="w-full my-1 border-t border-border" />
    <div>
      <span>{{ formatTime(entry.start_time) }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import moment from 'moment';
import { useSettings } from '../../../setting/composables/useSettings';
import type { TimelineEntryDto } from '../../api';

defineProps<{
  entry: TimelineEntryDto;
}>();

const { settings } = useSettings();

const formatTime = (isoString: string) => {
  const normalized = isoString.endsWith('Z') || isoString.includes('+') ? isoString : `${isoString}Z`;
  const fmt = settings.value.show_seconds === 'true' ? 'HH:mm:ss' : 'HH:mm';
  return moment(normalized).format(fmt);
};
</script>
