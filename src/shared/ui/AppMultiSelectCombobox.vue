<template>
  <PopoverRoot v-model:open="open">
    <PopoverTrigger as-child>
      <div
        role="combobox"
        tabindex="0"
        :aria-expanded="open"
        :aria-label="ariaLabel || placeholder"
        class="min-h-7 w-full rounded-lg border border-border bg-surface px-1.5 py-1 text-[11px] flex items-center justify-between gap-1 cursor-pointer transition hover:border-primary/50 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
        @keydown.enter.prevent="open = !open"
        @keydown.space.prevent="open = !open"
      >
        <div class="flex flex-wrap items-center gap-1 min-w-0 flex-1">
          <span
            v-for="item in modelValue"
            :key="item"
            :class="[
              'inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-medium max-w-full',
              chipClass,
            ]"
          >
            <span class="truncate">{{ item }}</span>
            <button
              type="button"
              class="shrink-0 rounded-sm hover:opacity-75 cursor-pointer"
              :aria-label="`${item} entfernen`"
              @click.stop="removeValue(item)"
            >
              <X class="w-2.5 h-2.5" />
            </button>
          </span>
          <span
            v-if="modelValue.length === 0"
            class="text-text-muted truncate px-0.5"
          >
            {{ placeholder }}
          </span>
        </div>
        <ChevronDown class="w-3.5 h-3.5 text-text-muted shrink-0" />
      </div>
    </PopoverTrigger>

    <PopoverPortal>
      <PopoverContent
        align="start"
        :side-offset="4"
        class="z-[60] w-[var(--reka-popover-trigger-width)] min-w-[220px] rounded-xl border border-border bg-surface text-text-main shadow-lg p-1.5 space-y-1.5 outline-none"
        @open-auto-focus.prevent="focusSearchInput"
      >
        <input
          ref="searchInputRef"
          v-model="query"
          type="text"
          class="input-text w-full text-[11px] py-1 px-2"
          :placeholder="searchPlaceholder"
          @keydown.enter.prevent="handleEnter"
          @keydown.esc.stop="open = false"
        >

        <div class="max-h-44 overflow-y-auto space-y-0.5">
          <button
            v-for="option in filteredOptions"
            :key="option"
            type="button"
            :class="[
              'w-full flex items-center justify-between gap-2 rounded-lg px-2 py-1 text-left text-xs transition-colors cursor-pointer',
              isSelected(option)
                ? 'bg-primary/10 text-primary font-medium'
                : 'text-text-main hover:bg-surface-hover',
            ]"
            @click="toggleValue(option)"
          >
            <span class="truncate">{{ option }}</span>
            <Check
              v-if="isSelected(option)"
              class="w-3.5 h-3.5 shrink-0 text-primary"
            />
          </button>

          <button
            v-if="canAddCustom"
            type="button"
            class="w-full flex items-center gap-1.5 rounded-lg px-2 py-1 text-left text-xs text-primary hover:bg-primary/10 transition-colors cursor-pointer"
            @click="addCustomValue"
          >
            <Plus class="w-3.5 h-3.5 shrink-0" />
            <span class="truncate">„{{ trimmedQuery }}“ hinzufügen</span>
          </button>

          <p
            v-if="loading"
            class="px-2 py-1.5 text-[11px] text-text-muted text-center"
          >
            Lade verfügbare Werte...
          </p>

          <p
            v-if="!loading && filteredOptions.length === 0 && !canAddCustom"
            class="px-2 py-2 text-[11px] text-text-muted text-center"
          >
            {{ emptyText }}
          </p>
        </div>
      </PopoverContent>
    </PopoverPortal>
  </PopoverRoot>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { PopoverContent, PopoverPortal, PopoverRoot, PopoverTrigger } from 'reka-ui';
import { Check, ChevronDown, Plus, X } from 'lucide-vue-next';

const props = withDefaults(
  defineProps<{
    modelValue: string[];
    options: string[];
    placeholder?: string;
    searchPlaceholder?: string;
    emptyText?: string;
    ariaLabel?: string;
    chipClass?: string;
    allowCustom?: boolean;
    loading?: boolean;
  }>(),
  {
    placeholder: 'Auswählen...',
    searchPlaceholder: 'Suchen oder eintippen...',
    emptyText: 'Keine Werte vorhanden',
    ariaLabel: '',
    chipClass: 'bg-primary/15 text-primary',
    allowCustom: true,
    loading: false,
  }
);

const emit = defineEmits<{ (e: 'update:modelValue', value: string[]): void }>();

const open = ref(false);
const query = ref('');
const searchInputRef = ref<HTMLInputElement | null>(null);

const trimmedQuery = computed(() => query.value.trim());

const allOptions = computed(() => {
  const seen = new Map<string, string>();
  for (const val of [...props.options, ...props.modelValue]) {
    const trimmed = val.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) seen.set(key, trimmed);
  }
  return Array.from(seen.values()).sort((a, b) =>
    a.localeCompare(b, undefined, { sensitivity: 'base' })
  );
});

const filteredOptions = computed(() => {
  const q = trimmedQuery.value.toLowerCase();
  if (!q) return allOptions.value;
  return allOptions.value.filter((opt) => opt.toLowerCase().includes(q));
});

const canAddCustom = computed(() => {
  if (!props.allowCustom || !trimmedQuery.value) return false;
  const q = trimmedQuery.value.toLowerCase();
  return !allOptions.value.some((opt) => opt.toLowerCase() === q);
});

const isSelected = (value: string): boolean =>
  props.modelValue.some((item) => item.toLowerCase() === value.toLowerCase());

const emitValues = (next: string[]) => emit('update:modelValue', next);

const toggleValue = (value: string) => {
  if (isSelected(value)) {
    removeValue(value);
    return;
  }
  emitValues([...props.modelValue, value]);
};

const removeValue = (value: string) => {
  const target = value.toLowerCase();
  emitValues(props.modelValue.filter((item) => item.toLowerCase() !== target));
};

const addCustomValue = () => {
  const value = trimmedQuery.value;
  if (!value) return;
  if (!isSelected(value)) {
    emitValues([...props.modelValue, value]);
  }
  query.value = '';
};

const handleEnter = () => {
  const q = trimmedQuery.value;
  if (!q) return;
  const exact = allOptions.value.find((opt) => opt.toLowerCase() === q.toLowerCase());
  if (exact) {
    if (!isSelected(exact)) emitValues([...props.modelValue, exact]);
    query.value = '';
    return;
  }
  if (props.allowCustom) addCustomValue();
};

const focusSearchInput = () => { nextTick(() => searchInputRef.value?.focus()); };
watch(open, (isOpen) => { if (!isOpen) query.value = ''; });
</script>
