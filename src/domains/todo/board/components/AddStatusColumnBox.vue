<template>
  <div :class="['w-72 shrink-0', addingColumn ? 'self-start' : 'h-full']">
    <button
      v-if="!addingColumn"
      type="button"
      class="w-full h-full min-h-[160px] py-4 px-4 rounded-xl border border-dashed border-primary/40 bg-primary/5 text-sm font-medium text-primary hover:border-primary hover:bg-primary/10 transition flex flex-col items-center justify-center gap-2 cursor-pointer"
      @click="openAddColumn"
    >
      <Plus class="w-5 h-5" />
      <span>Spalte hinzufügen</span>
    </button>

    <div
      v-else
      class="rounded-xl border border-border bg-surface p-3 space-y-3 shadow-xs"
    >
      <p class="text-xs font-semibold text-text-main">
        Neue Status-Spalte
      </p>
      <input
        v-model="newColumnName"
        type="text"
        class="input-text w-full text-sm"
        placeholder="z.B. Review, Wartend..."
        @keydown.enter.prevent="submitNewColumn"
        @keydown.esc.prevent="addingColumn = false"
      >
      <div class="flex items-center gap-1.5 flex-wrap">
        <button
          v-for="swatch in STATUS_COLOR_SWATCHES"
          :key="swatch"
          type="button"
          :class="[
            'w-5 h-5 rounded-full border transition cursor-pointer',
            newColumnColor === swatch
              ? 'ring-2 ring-primary ring-offset-1 border-white'
              : 'border-transparent',
          ]"
          :style="{ backgroundColor: swatch }"
          @click="newColumnColor = swatch"
        />
      </div>
      <div class="flex items-center justify-end gap-2">
        <AppButton
          variant="ghost"
          size="sm"
          @click="addingColumn = false"
        >
          Abbrechen
        </AppButton>
        <AppButton
          variant="primary"
          size="sm"
          :disabled="!newColumnName.trim()"
          @click="submitNewColumn"
        >
          Erstellen
        </AppButton>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { Plus } from 'lucide-vue-next';
import AppButton from '../../../../shared/ui/AppButton.vue';
import { STATUS_COLOR_SWATCHES } from '../composables/todoHelpers';

const emit = defineEmits<{
  (e: 'create-column', name: string, color: string | null): void;
}>();

const addingColumn = ref(false);
const newColumnName = ref('');
const newColumnColor = ref('#3b82f6');

const openAddColumn = () => {
  newColumnName.value = '';
  newColumnColor.value = '#3b82f6';
  addingColumn.value = true;
};

const submitNewColumn = () => {
  const trimmed = newColumnName.value.trim();
  if (!trimmed) return;
  emit('create-column', trimmed, newColumnColor.value);
  addingColumn.value = false;
  newColumnName.value = '';
};
</script>
