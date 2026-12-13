<template>
  <DialogRoot
    :open="modelValue"
    @update:open="$emit('update:modelValue', $event)"
  >
    <DialogPortal>
      <DialogOverlay class="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs transition-opacity" />
      <DialogContent
        class="fixed left-1/2 top-1/2 z-50 w-[94vw] max-w-xl max-h-[86vh] -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-surface border border-border shadow-2xl overflow-hidden flex flex-col focus:outline-none"
        @keydown.ctrl.enter.prevent="$emit('save')"
      >
        <!-- Slim Header -->
        <div class="px-5 py-3 border-b border-border/80 flex items-center justify-between gap-3 shrink-0 bg-surface-variant/20">
          <DialogTitle class="text-xs font-semibold uppercase tracking-wider text-text-muted">
            {{ isEdit ? 'Meeting bearbeiten' : 'Neues Meeting' }}
          </DialogTitle>
          <DialogClose as-child>
            <button
              type="button"
              class="p-1 rounded-lg text-text-muted hover:text-text-main hover:bg-surface-hover transition cursor-pointer"
              aria-label="Schließen"
            >
              <X class="w-4 h-4" />
            </button>
          </DialogClose>
        </div>

        <!-- Body -->
        <div class="p-6 overflow-y-auto space-y-5">
          <!-- Prominent Title -->
          <input
            v-model="editedItem.name"
            type="text"
            placeholder="Meeting-Name, z. B. Daily Standup..."
            class="w-full bg-transparent text-lg font-semibold text-text-main placeholder:text-text-muted/50 outline-none"
          >

          <!-- 7-Day Segmented Toggle Pills -->
          <div class="space-y-1.5">
            <span class="block text-xs font-medium text-text-muted select-none">Wochentage</span>
            <div class="grid grid-cols-7 gap-1.5">
              <button
                v-for="(dayName, index) in dayNames"
                :key="index"
                type="button"
                :class="[
                  'h-8 rounded-lg text-xs font-medium border transition cursor-pointer select-none',
                  isDaySelected(index)
                    ? 'bg-primary/15 text-primary border-primary/40 font-semibold'
                    : 'bg-surface-variant/40 text-text-muted border-border hover:text-text-main hover:bg-surface-hover',
                ]"
                @click="toggleDay(index)"
              >
                {{ dayName }}
              </button>
            </div>
          </div>

          <!-- Start Time & Duration (exact matching heights) -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
            <AppTimePicker
              v-model="editedItem.start_time"
              label="Startzeit"
            />

            <div class="flex flex-col gap-1 w-full">
              <label class="text-xs font-medium text-text-muted select-none">Dauer</label>
              <div class="relative flex items-center">
                <input
                  v-model.number="editedItem.estimated_duration"
                  type="number"
                  min="0"
                  placeholder="30"
                  class="input-text h-9 pl-3 pr-11 py-0 text-sm tabular-nums"
                >
                <span class="absolute right-3 text-xs text-text-muted pointer-events-none select-none">Min.</span>
              </div>
              <div class="flex items-center gap-1 pt-0.5">
                <button
                  v-for="mins in QUICK_DURATIONS"
                  :key="mins"
                  type="button"
                  :class="[
                    'px-2 py-0.5 rounded-md text-[11px] font-medium border transition cursor-pointer',
                    editedItem.estimated_duration === mins
                      ? 'bg-primary/15 text-primary border-primary/35'
                      : 'bg-surface-variant/40 text-text-muted border-border/70 hover:text-text-main',
                  ]"
                  @click="editedItem.estimated_duration = mins"
                >
                  {{ mins }}m
                </button>
              </div>
            </div>
          </div>

          <label class="flex items-center gap-2 text-xs text-text-main cursor-pointer select-none">
            <input
              v-model="editedItem.auto_stop"
              type="checkbox"
              class="accent-primary rounded"
            >
            <span>Automatisch nach Ablauf der Dauer beenden</span>
          </label>

          <div class="pt-4 border-t border-border/60 space-y-4">
            <ActivityAutocomplete
              v-model="editedItem.activity_id"
              label="Tätigkeit"
              clearable
            />

            <YattTagSelect
              v-model="selectedTags"
              label="Tags"
            />
          </div>
        </div>

        <!-- Single Clean Footer -->
        <div class="px-5 py-3 border-t border-border/80 bg-surface-variant/20 flex items-center justify-end gap-2 shrink-0">
          <AppButton
            variant="ghost"
            size="sm"
            @click="$emit('update:modelValue', false)"
          >
            Abbrechen
          </AppButton>
          <AppButton
            variant="primary"
            size="sm"
            :disabled="!editedItem.name?.trim()"
            @click="$emit('save')"
          >
            {{ isEdit ? 'Speichern' : 'Erstellen' }}
          </AppButton>
        </div>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { DialogClose, DialogContent, DialogOverlay, DialogPortal, DialogRoot, DialogTitle } from 'reka-ui';
import { X } from 'lucide-vue-next';
import AppButton from '../../../shared/ui/AppButton.vue';
import AppTimePicker from '../../../shared/ui/AppTimePicker.vue';
import YattTagSelect from '../../tag/select/components/YattTagSelect.vue';
import ActivityAutocomplete from '../../activity/autocomplete/components/ActivityAutocomplete.vue';
import type { Meeting } from '../api';

const QUICK_DURATIONS = [15, 30, 45, 60];

defineProps<{
  modelValue: boolean;
  dayNames: string[];
}>();

defineEmits<{
  (e: 'update:modelValue', value: boolean): void;
  (e: 'save'): void;
}>();

const editedItem = defineModel<Partial<Meeting>>('editedItem', { required: true });
const selectedDays = defineModel<string[]>('selectedDays', { required: true });
const selectedTags = defineModel<string[]>('selectedTags', { required: true });

const isEdit = computed(() => Boolean(editedItem.value.id));
const isDaySelected = (index: number) => selectedDays.value.includes(String(index));

const toggleDay = (index: number) => {
  const key = String(index);
  selectedDays.value = isDaySelected(index)
    ? selectedDays.value.filter((d) => d !== key)
    : [...selectedDays.value, key].sort((a, b) => Number(a) - Number(b));
};
</script>
