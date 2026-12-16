<template>
  <PopoverRoot v-model:open="open">
    <PopoverTrigger as-child>
      <button
        type="button"
        class="h-8 inline-flex items-center justify-between gap-2 px-2.5 rounded-lg border border-border bg-surface text-xs text-text-main hover:border-primary/50 focus:border-primary focus:ring-1 focus:ring-primary outline-none transition cursor-pointer w-full"
      >
        <span class="flex items-center gap-2 min-w-0">
          <Calendar class="w-3.5 h-3.5 text-primary shrink-0" />
          <template v-if="displayLabel">
            <span class="truncate font-medium text-text-main">{{ displayLabel }}</span>
          </template>
          <template v-else>
            <span
              v-if="presetTitle"
              class="truncate font-medium text-text-main"
            >{{ presetTitle }}</span>
            <span
              v-if="presetTitle"
              class="h-3 w-px bg-border shrink-0"
            />
            <span :class="['truncate tabular-nums', presetTitle ? 'text-text-muted' : 'font-medium text-text-main']">
              {{ rangeText }}
            </span>
          </template>
        </span>
        <ChevronDown class="w-3.5 h-3.5 text-text-muted shrink-0" />
      </button>
    </PopoverTrigger>

    <PopoverPortal>
      <PopoverContent
        align="start"
        :side-offset="6"
        class="z-50 rounded-xl border border-border bg-surface p-3 text-text-main shadow-2xl outline-none flex flex-col sm:flex-row gap-3"
      >
        <!-- Quick Presets -->
        <div class="flex sm:flex-col gap-1 sm:w-36 sm:border-r sm:border-border sm:pr-3 flex-wrap">
          <button
            v-for="preset in DATE_RANGE_PRESETS"
            :key="preset.value"
            type="button"
            :class="[
              'px-2.5 py-1.5 rounded-lg text-xs font-medium text-left transition cursor-pointer',
              activePreset === preset.value
                ? 'bg-primary/15 text-primary font-semibold'
                : 'text-text-muted hover:text-text-main hover:bg-surface-hover',
            ]"
            @click="selectPreset(preset.value)"
          >
            {{ preset.title }}
          </button>
        </div>

        <!-- Range Calendar -->
        <RangeCalendarRoot
          v-slot="{ weekDays, grid }"
          :model-value="calendarRange"
          locale="de-DE"
          :week-starts-on="1"
          class="select-none"
          @update:model-value="onCalendarChange"
        >
          <RangeCalendarHeader class="flex items-center justify-between mb-2">
            <RangeCalendarPrev
              class="inline-flex items-center justify-center w-7 h-7 rounded-lg text-text-muted hover:text-text-main hover:bg-surface-hover transition cursor-pointer"
              aria-label="Vorheriger Monat"
            >
              <ChevronLeft class="w-4 h-4" />
            </RangeCalendarPrev>
            <RangeCalendarHeading class="text-xs font-semibold text-text-main capitalize" />
            <RangeCalendarNext
              class="inline-flex items-center justify-center w-7 h-7 rounded-lg text-text-muted hover:text-text-main hover:bg-surface-hover transition cursor-pointer"
              aria-label="Nächster Monat"
            >
              <ChevronRight class="w-4 h-4" />
            </RangeCalendarNext>
          </RangeCalendarHeader>

          <RangeCalendarGrid
            v-for="month in grid"
            :key="month.value.toString()"
            class="w-full border-collapse"
          >
            <RangeCalendarGridHead>
              <RangeCalendarGridRow class="flex justify-between mb-1">
                <RangeCalendarHeadCell
                  v-for="day in weekDays"
                  :key="day"
                  class="w-8 text-center text-[11px] font-medium text-text-muted"
                >
                  {{ day }}
                </RangeCalendarHeadCell>
              </RangeCalendarGridRow>
            </RangeCalendarGridHead>
            <RangeCalendarGridBody>
              <RangeCalendarGridRow
                v-for="(weekDates, idx) in month.rows"
                :key="`w-${idx}`"
                class="flex justify-between mt-0.5"
              >
                <RangeCalendarCell
                  v-for="weekDate in weekDates"
                  :key="weekDate.toString()"
                  :date="weekDate"
                  class="p-0"
                >
                  <RangeCalendarCellTrigger
                    :day="weekDate"
                    :month="month.value"
                    class="inline-flex items-center justify-center w-8 h-8 rounded-lg text-xs tabular-nums transition cursor-pointer outline-none hover:bg-surface-hover data-[today]:border data-[today]:border-primary/50 data-[selected]:bg-primary/20 data-[selected]:text-primary data-[selection-start]:bg-primary data-[selection-start]:text-white data-[selection-start]:font-semibold data-[selection-end]:bg-primary data-[selection-end]:text-white data-[selection-end]:font-semibold data-[outside-view]:text-text-muted/35"
                  />
                </RangeCalendarCell>
              </RangeCalendarGridRow>
            </RangeCalendarGridBody>
          </RangeCalendarGrid>
        </RangeCalendarRoot>
      </PopoverContent>
    </PopoverPortal>
  </PopoverRoot>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { format, startOfDay, endOfDay, parseISO } from 'date-fns';
import { parseDate, type DateValue } from '@internationalized/date';
import {
  PopoverRoot,
  PopoverTrigger,
  PopoverPortal,
  PopoverContent,
  RangeCalendarRoot,
  RangeCalendarHeader,
  RangeCalendarHeading,
  RangeCalendarPrev,
  RangeCalendarNext,
  RangeCalendarGrid,
  RangeCalendarGridHead,
  RangeCalendarGridBody,
  RangeCalendarGridRow,
  RangeCalendarHeadCell,
  RangeCalendarCell,
  RangeCalendarCellTrigger,
  type DateRange,
} from 'reka-ui';
import { Calendar, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-vue-next';
import { DATE_RANGE_PRESETS, resolvePresetRange } from './dateRangePresets';

const props = defineProps<{
  startDate: Date;
  endDate: Date;
  activePreset?: string;
  displayLabel?: string;
}>();

const emit = defineEmits<{
  (e: 'select-range', start: Date, end: Date, preset: string): void;
}>();

const open = ref(false);

const toDateValue = (date: Date): DateValue => parseDate(format(date, 'yyyy-MM-dd'));

const calendarRange = computed<DateRange>(() => ({
  start: toDateValue(props.startDate),
  end: toDateValue(props.endDate),
}));

const presetTitle = computed(() =>
  DATE_RANGE_PRESETS.find((p) => p.value === props.activePreset)?.title ?? ''
);

const rangeText = computed(() => {
  const s = format(props.startDate, 'dd.MM.');
  const e = format(props.endDate, 'dd.MM.yyyy');
  return format(props.startDate, 'yyyy-MM-dd') === format(props.endDate, 'yyyy-MM-dd') ? e : `${s} – ${e}`;
});

const selectPreset = (preset: string) => {
  const [s, e] = resolvePresetRange(preset, new Date());
  emit('select-range', s, e, preset);
  open.value = false;
};

const onCalendarChange = (range: DateRange) => {
  if (range.start && range.end) {
    emit('select-range', startOfDay(parseISO(range.start.toString())), endOfDay(parseISO(range.end.toString())), 'custom');
    open.value = false;
  }
};
</script>
