<template>
  <div class="flex flex-col gap-1 w-full">
    <label
      v-if="label"
      class="text-xs font-medium text-text-muted select-none"
    >
      {{ label }}
    </label>

    <PopoverRoot v-model:open="popoverOpen">
      <PopoverAnchor as-child>
        <TimeFieldRoot
          v-slot="{ segments }"
          :model-value="internalValue"
          :disabled="disabled"
          :hour-cycle="24"
          :granularity="granularity"
          locale="de-DE"
          :class="[
            'inline-flex w-full items-center justify-between gap-1.5 rounded-lg border border-border bg-surface text-text-main transition outline-none',
            'hover:border-primary/50 focus-within:border-primary focus-within:ring-1 focus-within:ring-primary',
            disabled ? 'opacity-50 cursor-not-allowed' : '',
            size === 'sm' ? 'h-8 px-2.5 text-xs' : 'h-9 px-3 text-sm',
          ]"
          @update:model-value="onUpdate"
        >
          <div class="flex items-center">
            <template
              v-for="item in segments"
              :key="item.part"
            >
              <TimeFieldInput
                v-if="item.part === 'literal'"
                :part="item.part"
                class="text-text-muted px-0.5 select-none"
              >
                {{ item.value }}
              </TimeFieldInput>
              <TimeFieldInput
                v-else
                :part="item.part"
                class="rounded px-0.5 tabular-nums outline-none focus:bg-primary/20 focus:text-primary data-[placeholder]:text-text-muted"
              >
                {{ item.value }}
              </TimeFieldInput>
            </template>
          </div>

          <PopoverTrigger as-child>
            <button
              type="button"
              :disabled="disabled"
              aria-label="Uhrzeit auswählen"
              class="p-1 -mr-1 rounded-md text-text-muted hover:text-text-main hover:bg-surface-hover transition cursor-pointer disabled:pointer-events-none"
            >
              <Clock class="w-3.5 h-3.5" />
            </button>
          </PopoverTrigger>
        </TimeFieldRoot>
      </PopoverAnchor>

      <PopoverPortal>
        <PopoverContent
          align="start"
          :side-offset="6"
          :class="[portalZClass, 'rounded-xl border border-border bg-surface p-2.5 text-text-main shadow-2xl outline-none space-y-2', granularity === 'second' ? 'w-72' : 'w-56']"
        >
          <div :class="['grid gap-2', granularity === 'second' ? 'grid-cols-3' : 'grid-cols-2']">
            <div
              v-for="col in timeColumns"
              :key="col.label"
              class="flex flex-col gap-1"
            >
              <span class="text-[10px] font-semibold uppercase tracking-wider text-text-muted px-1.5">{{ col.label }}</span>
              <div class="h-44 overflow-y-auto space-y-0.5 pr-0.5">
                <button
                  v-for="val in col.values"
                  :key="val"
                  type="button"
                  :class="[
                    'w-full py-1 rounded-md text-xs font-mono tabular-nums transition cursor-pointer',
                    col.selected === val
                      ? 'bg-primary text-white font-semibold'
                      : 'text-text-main hover:bg-surface-hover',
                  ]"
                  @click="col.onSelect(val)"
                >
                  {{ pad2(val) }}
                </button>
              </div>
            </div>
          </div>

          <div class="pt-2 border-t border-border/60 flex items-center justify-between gap-1">
            <button
              v-for="preset in QUICK_TIMES"
              :key="preset"
              type="button"
              class="px-1.5 py-0.5 rounded text-[11px] font-mono text-text-muted hover:text-primary hover:bg-primary/10 transition cursor-pointer"
              @click="applyQuickTime(preset)"
            >
              {{ preset }}
            </button>
          </div>
        </PopoverContent>
      </PopoverPortal>
    </PopoverRoot>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { Time } from '@internationalized/date';
import { PopoverAnchor, PopoverContent, PopoverPortal, PopoverRoot, PopoverTrigger, TimeFieldInput, TimeFieldRoot, type TimeValue } from 'reka-ui';
import { Clock } from 'lucide-vue-next';
import { usePortalLayerZClass } from './dialogLayerContext';

const portalZClass = usePortalLayerZClass('z-[60]');

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const STEP_5 = Array.from({ length: 12 }, (_, i) => i * 5);
const QUICK_TIMES = ['09:00', '09:30', '10:00', '14:00'];

const props = withDefaults(
  defineProps<{
    modelValue?: string;
    label?: string;
    disabled?: boolean;
    size?: 'sm' | 'md';
    granularity?: 'minute' | 'second';
  }>(),
  { modelValue: '', label: '', disabled: false, size: 'md', granularity: 'minute' }
);

const emit = defineEmits<{ (e: 'update:modelValue', value: string): void }>();
const popoverOpen = ref(false);
const pad2 = (n: number) => String(n).padStart(2, '0');

const parseTimeValue = (raw: string): TimeValue | undefined => {
  if (!raw) return undefined;
  const match = /^(\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(raw.trim());
  if (!match) return undefined;
  const [hour, minute, second] = [Number(match[1]), Number(match[2]), match[3] ? Number(match[3]) : 0];
  if (hour > 23 || minute > 59 || second > 59) return undefined;
  return new Time(hour, minute, second);
};

const internalValue = computed<TimeValue | undefined>(() => parseTimeValue(props.modelValue));
const selectedHour = computed(() => internalValue.value?.hour ?? 9);
const selectedMinute = computed(() => internalValue.value?.minute ?? 0);
const selectedSecond = computed(() => internalValue.value?.second ?? 0);

const emitFormatted = (hour: number, minute: number, second = 0) => {
  const base = `${pad2(hour)}:${pad2(minute)}`;
  emit('update:modelValue', props.granularity === 'second' ? `${base}:${pad2(second)}` : base);
};

const onUpdate = (val: TimeValue | undefined) => {
  if (!val) { emit('update:modelValue', ''); return; }
  emitFormatted(val.hour, val.minute, val.second);
};

const selectHour = (h: number) => emitFormatted(h, selectedMinute.value, selectedSecond.value);
const selectMinute = (m: number) => {
  emitFormatted(selectedHour.value, m, selectedSecond.value);
  if (props.granularity !== 'second') popoverOpen.value = false;
};
const selectSecond = (s: number) => {
  emitFormatted(selectedHour.value, selectedMinute.value, s);
  popoverOpen.value = false;
};
const applyQuickTime = (preset: string) => {
  const [h, m] = preset.split(':').map(Number);
  emitFormatted(h, m, selectedSecond.value);
  popoverOpen.value = false;
};

const timeColumns = computed(() => {
  const cols = [
    { label: 'Std', values: HOURS, selected: selectedHour.value, onSelect: selectHour },
    { label: 'Min', values: STEP_5, selected: selectedMinute.value, onSelect: selectMinute },
  ];
  if (props.granularity === 'second') {
    cols.push({ label: 'Sek', values: STEP_5, selected: selectedSecond.value, onSelect: selectSecond });
  }
  return cols;
});
</script>
