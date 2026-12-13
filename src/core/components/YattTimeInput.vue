<template>
  <div class="flex flex-col gap-1 w-full">
    <label
      v-if="label"
      class="text-xs font-medium text-text-muted select-none"
    >
      {{ label }}
    </label>
    <AppTimePicker
      v-model="pickerTime"
      :size="density === 'compact' ? 'sm' : 'md'"
      :granularity="granularity"
    />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import moment from 'moment';
import AppTimePicker from '../../shared/ui/AppTimePicker.vue';

const ISO_DATE_FMT = 'YYYY-MM-DD';
const UTC_ISO_FMT = 'YYYY-MM-DDTHH:mm:ss';

const props = withDefaults(
  defineProps<{
    label?: string;
    density?: 'default' | 'comfortable' | 'compact';
    hideDetails?: boolean;
    baseDate?: string;
    granularity?: 'minute' | 'second';
  }>(),
  { label: '', density: 'default', hideDetails: false, baseDate: undefined, granularity: 'minute' }
);

const modelValue = defineModel<string | null>({ default: null });

const extractExistingSeconds = (raw: string | null): string => {
  if (!raw) return '00';
  if (raw.includes('T')) return moment(`${raw}Z`).format('ss');
  const match = /^\d{1,2}:\d{2}:(\d{2})/.exec(raw.trim());
  return match ? match[1] : '00';
};

const resolveTimeWithSeconds = (val: string): string => {
  if (props.granularity === 'second') {
    return val.length === 5 ? `${val}:00` : val.substring(0, 8);
  }
  return `${val.substring(0, 5)}:${extractExistingSeconds(modelValue.value)}`;
};

const displayTime = computed(() => {
  if (!modelValue.value) return '';
  const fmt = props.granularity === 'second' ? 'HH:mm:ss' : 'HH:mm';
  if (modelValue.value.includes('T')) {
    return moment(`${modelValue.value}Z`).format(fmt);
  }
  return props.granularity === 'second'
    ? modelValue.value.substring(0, 8)
    : modelValue.value.substring(0, 5);
});

const pickerTime = computed({
  get: () => displayTime.value,
  set: (val: string) => {
    if (!val) {
      modelValue.value = null;
      return;
    }

    const timeWithSecs = resolveTimeWithSeconds(val);
    const isoSource = [modelValue.value, props.baseDate].find((s) => s?.includes('T'));
    if (isoSource) {
      const datePart = moment(`${isoSource}Z`).format(ISO_DATE_FMT);
      modelValue.value = moment(`${datePart}T${timeWithSecs}`, UTC_ISO_FMT)
        .utc()
        .format(UTC_ISO_FMT);
      return;
    }

    modelValue.value = timeWithSecs;
  },
});
</script>
