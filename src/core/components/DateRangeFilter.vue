<template>
  <div class="flex flex-col gap-1 w-full">
    <label
      v-if="label"
      class="text-xs font-medium text-text-muted select-none"
    >
      {{ label }}
    </label>
    <AppDateRangePicker
      :start-date="startDateObj"
      :end-date="endDateObj"
      :active-preset="selectedPreset"
      @select-range="onRangeSelected"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, watch } from 'vue';
import AppDateRangePicker from '../../shared/ui/AppDateRangePicker.vue';
import { resolvePresetRange } from '../../shared/ui/dateRangePresets';

const props = withDefaults(
  defineProps<{
    loading?: boolean;
    defaultPreset?: string;
    label?: string;
  }>(),
  {
    loading: false,
    defaultPreset: 'this_week',
    label: 'Zeitraum',
  }
);

const emit = defineEmits<{
  (e: 'update:dateRange', start: Date, end: Date): void;
}>();

const selectedPreset = ref(props.defaultPreset);
const [initialStart, initialEnd] = resolvePresetRange(props.defaultPreset || 'this_week', new Date());
const startDateObj = ref<Date>(initialStart);
const endDateObj = ref<Date>(initialEnd);

const onRangeSelected = (start: Date, end: Date, preset: string) => {
  selectedPreset.value = preset;
  startDateObj.value = start;
  endDateObj.value = end;
  emit('update:dateRange', start, end);
};

watch(
  () => props.defaultPreset,
  (nextPreset) => {
    if (!nextPreset || nextPreset === selectedPreset.value) return;
    const [s, e] = resolvePresetRange(nextPreset, new Date());
    onRangeSelected(s, e, nextPreset);
  }
);

onMounted(() => {
  const preset = props.defaultPreset || 'this_week';
  const [s, e] = resolvePresetRange(preset, new Date());
  onRangeSelected(s, e, preset);
});
</script>
