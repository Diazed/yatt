<template>
  <AppDialog
    :open="open"
    :title="existingAdjustment ? 'Tages-Soll bearbeiten' : 'Soll-Zeit / Abwesenheit anpassen'"
    max-width="md"
    @update:open="$emit('update:open', $event)"
  >
    <div class="space-y-4">
      <div
        v-if="existingAdjustment"
        class="flex flex-col gap-1"
      >
        <label class="text-xs font-medium text-text-muted">Datum</label>
        <AppDatePicker
          v-model="startDate"
          disabled
        />
      </div>
      <div
        v-else
        class="space-y-2"
      >
        <div class="grid grid-cols-2 gap-3">
          <div class="flex flex-col gap-1">
            <label class="text-xs font-medium text-text-muted">Von</label>
            <AppDatePicker v-model="startDate" />
          </div>
          <div class="flex flex-col gap-1">
            <label class="text-xs font-medium text-text-muted">Bis</label>
            <AppDatePicker v-model="endDate" />
          </div>
        </div>
        <label
          v-if="isMultiDay"
          class="inline-flex items-center gap-2 text-xs text-text-muted cursor-pointer select-none"
        >
          <input
            v-model="skipZeroTargetDays"
            type="checkbox"
            class="accent-primary rounded"
          >
          <span>Wochenenden / 0h-Tage überspringen</span>
        </label>
      </div>

      <div class="space-y-2.5">
        <div class="flex items-center justify-between gap-2">
          <label class="text-xs font-medium text-text-muted">Soll-Zeit pro Tag</label>
          <span class="text-[11px] text-text-muted">Standard: {{ baseDayHours }}h</span>
        </div>

        <div class="grid grid-cols-3 gap-2">
          <button
            v-for="preset in durationPresets"
            :key="preset.label"
            type="button"
            :class="[
              'flex flex-col items-center justify-center py-2 px-2 rounded-xl border text-center transition cursor-pointer',
              Number(targetHoursInput) === preset.hours
                ? 'border-primary bg-primary/10 text-primary ring-1 ring-primary/30'
                : 'border-border bg-surface hover:bg-surface-hover text-text-main',
            ]"
            @click="applyPreset(preset)"
          >
            <span class="text-xs font-bold tabular-nums">{{ preset.hoursLabel }}</span>
            <span class="text-[10px] text-text-muted">{{ preset.label }}</span>
          </button>
        </div>

        <AppInput
          v-model="targetHoursInput"
          type="number"
          suffix="Std."
          step="0.5"
          min="0"
          max="24"
          placeholder="z. B. 0, 4, 5.5 oder 8"
        />

        <p class="text-[11px] text-text-muted bg-surface-variant/40 border border-border/70 rounded-lg px-3 py-2 leading-relaxed">
          {{ effectHint }}
        </p>
      </div>

      <AppInput
        v-model="note"
        label="Notiz"
        optional
        placeholder="z. B. Urlaub, Gleittag, Krank, Arzttermin..."
      />
    </div>

    <template #footer>
      <AppButton
        v-if="existingAdjustment"
        variant="danger"
        size="sm"
        class="mr-auto"
        :loading="saving"
        @click="remove"
      >
        Zurücksetzen
      </AppButton>
      <AppButton
        variant="ghost"
        size="sm"
        @click="$emit('update:open', false)"
      >
        Abbrechen
      </AppButton>
      <AppButton
        variant="primary"
        size="sm"
        :disabled="!canSave"
        :loading="saving"
        @click="save"
      >
        Speichern
      </AppButton>
    </template>
  </AppDialog>
</template>

<script setup lang="ts">
import { toRef } from 'vue';
import AppDialog from '../../../shared/ui/AppDialog.vue';
import AppDatePicker from '../../../shared/ui/AppDatePicker.vue';
import AppInput from '../../../shared/ui/AppInput.vue';
import AppButton from '../../../shared/ui/AppButton.vue';
import type { DayAdjustment } from '../api';
import { useDayAdjustmentDialog } from '../composables/useDayAdjustmentDialog';

const props = withDefaults(
  defineProps<{
    open: boolean;
    initialDate?: string;
    initialEndDate?: string;
    existingAdjustment?: DayAdjustment | null;
  }>(),
  { initialDate: '', initialEndDate: '', existingAdjustment: null }
);

const emit = defineEmits<{
  (e: 'update:open', value: boolean): void;
  (e: 'saved'): void;
}>();

const {
  startDate,
  endDate,
  targetHoursInput,
  note,
  skipZeroTargetDays,
  saving,
  isMultiDay,
  baseDayHours,
  durationPresets,
  canSave,
  effectHint,
  applyPreset,
  save,
  remove,
} = useDayAdjustmentDialog({
  open: toRef(props, 'open'),
  initialDate: toRef(props, 'initialDate'),
  initialEndDate: toRef(props, 'initialEndDate'),
  existingAdjustment: toRef(props, 'existingAdjustment'),
  onSuccess: () => {
    emit('saved');
    emit('update:open', false);
  },
});
</script>
