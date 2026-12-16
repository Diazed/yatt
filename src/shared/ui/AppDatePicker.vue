<template>
  <DatePickerRoot
    :model-value="internalValue"
    :disabled="disabled"
    locale="de-DE"
    :week-starts-on="1"
    @update:model-value="onUpdate"
  >
    <DatePickerField
      v-slot="{ segments }"
      :class="[
        'inline-flex w-full items-center justify-between gap-1 rounded-lg border border-border bg-surface text-text-main transition outline-none',
        'hover:border-primary/50 focus-within:border-primary focus-within:ring-1 focus-within:ring-primary',
        disabled ? 'opacity-50 cursor-not-allowed' : '',
        size === 'sm' ? 'h-8 px-2.5 text-xs' : 'h-9 px-3 text-sm',
      ]"
    >
      <div class="flex items-center">
        <template
          v-for="item in segments"
          :key="item.part"
        >
          <DatePickerInput
            v-if="item.part === 'literal'"
            :part="item.part"
            class="text-text-muted px-0.5 select-none"
          >
            {{ item.value }}
          </DatePickerInput>
          <DatePickerInput
            v-else
            :part="item.part"
            class="rounded px-0.5 tabular-nums outline-none focus:bg-primary/20 focus:text-primary data-[placeholder]:text-text-muted"
          >
            {{ item.value }}
          </DatePickerInput>
        </template>
      </div>

      <div class="flex items-center gap-0.5 shrink-0">
        <button
          v-if="clearable && modelValue && !disabled"
          type="button"
          class="p-0.5 rounded text-text-muted hover:text-text-main hover:bg-surface-hover transition"
          aria-label="Datum löschen"
          @click="emit('update:modelValue', '')"
        >
          <X class="w-3.5 h-3.5" />
        </button>
        <DatePickerTrigger
          class="p-1 rounded text-text-muted hover:text-text-main hover:bg-surface-hover transition outline-none disabled:pointer-events-none"
          aria-label="Kalender öffnen"
        >
          <Calendar class="w-3.5 h-3.5" />
        </DatePickerTrigger>
      </div>
    </DatePickerField>

    <DatePickerContent
      :side-offset="6"
      class="rounded-xl border border-border bg-surface p-3 text-text-main shadow-xl outline-none"
      :class="portalZClass"
    >
      <DatePickerCalendar v-slot="{ weekDays, grid }">
        <DatePickerHeader class="flex items-center justify-between mb-2">
          <DatePickerPrev
            class="inline-flex items-center justify-center w-7 h-7 rounded-lg text-text-muted hover:text-text-main hover:bg-surface-hover transition cursor-pointer"
            aria-label="Vorheriger Monat"
          >
            <ChevronLeft class="w-4 h-4" />
          </DatePickerPrev>
          <DatePickerHeading class="text-xs font-semibold text-text-main capitalize" />
          <DatePickerNext
            class="inline-flex items-center justify-center w-7 h-7 rounded-lg text-text-muted hover:text-text-main hover:bg-surface-hover transition cursor-pointer"
            aria-label="Nächster Monat"
          >
            <ChevronRight class="w-4 h-4" />
          </DatePickerNext>
        </DatePickerHeader>

        <DatePickerGrid
          v-for="month in grid"
          :key="month.value.toString()"
          class="w-full border-collapse select-none"
        >
          <DatePickerGridHead>
            <DatePickerGridRow class="flex justify-between mb-1">
              <DatePickerHeadCell
                v-for="day in weekDays"
                :key="day"
                class="w-8 text-center text-[11px] font-medium text-text-muted"
              >
                {{ day }}
              </DatePickerHeadCell>
            </DatePickerGridRow>
          </DatePickerGridHead>
          <DatePickerGridBody>
            <DatePickerGridRow
              v-for="(weekDates, index) in month.rows"
              :key="`week-${index}`"
              class="flex justify-between mt-0.5"
            >
              <DatePickerCell
                v-for="weekDate in weekDates"
                :key="weekDate.toString()"
                :date="weekDate"
                class="p-0"
              >
                <DatePickerCellTrigger
                  :day="weekDate"
                  :month="month.value"
                  class="inline-flex items-center justify-center w-8 h-8 rounded-lg text-xs tabular-nums transition cursor-pointer outline-none hover:bg-surface-hover focus:ring-1 focus:ring-primary data-[today]:border data-[today]:border-primary/50 data-[selected]:bg-primary data-[selected]:text-white data-[selected]:font-semibold data-[outside-view]:text-text-muted/40 data-[disabled]:opacity-30 data-[disabled]:pointer-events-none"
                />
              </DatePickerCell>
            </DatePickerGridRow>
          </DatePickerGridBody>
        </DatePickerGrid>
      </DatePickerCalendar>
    </DatePickerContent>
  </DatePickerRoot>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { parseDate, type DateValue } from '@internationalized/date';
import {
  DatePickerCalendar,
  DatePickerCell,
  DatePickerCellTrigger,
  DatePickerContent,
  DatePickerField,
  DatePickerGrid,
  DatePickerGridBody,
  DatePickerGridHead,
  DatePickerGridRow,
  DatePickerHeadCell,
  DatePickerHeader,
  DatePickerHeading,
  DatePickerInput,
  DatePickerNext,
  DatePickerPrev,
  DatePickerRoot,
  DatePickerTrigger,
} from 'reka-ui';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-vue-next';
import { usePortalLayerZClass } from './dialogLayerContext';

const portalZClass = usePortalLayerZClass('z-50');

const props = withDefaults(
  defineProps<{
    modelValue: string;
    disabled?: boolean;
    size?: 'sm' | 'md';
    clearable?: boolean;
  }>(),
  {
    disabled: false,
    size: 'md',
    clearable: false,
  }
);

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void;
}>();

const internalValue = computed<DateValue | undefined>(() => {
  if (!props.modelValue) return undefined;
  try {
    return parseDate(props.modelValue.slice(0, 10));
  } catch {
    return undefined;
  }
});

const onUpdate = (val: DateValue | undefined) => {
  emit('update:modelValue', val ? val.toString() : '');
};
</script>
