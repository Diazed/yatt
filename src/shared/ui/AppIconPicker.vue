<template>
  <div class="flex flex-col gap-1 w-full">
    <label
      v-if="label"
      class="text-xs font-medium text-text-muted select-none"
    >
      {{ label }}
    </label>

    <PopoverRoot v-model:open="open">
      <PopoverAnchor as-child>
        <div
          :class="[
            'inline-flex w-full items-center justify-between gap-2 rounded-lg border border-border bg-surface text-text-main transition',
            'hover:border-primary/50 focus-within:border-primary focus-within:ring-1 focus-within:ring-primary',
            size === 'sm' ? 'h-8 px-2.5 text-xs' : 'h-9 px-3 text-sm',
          ]"
        >
          <PopoverTrigger as-child>
            <button
              type="button"
              class="flex items-center justify-between gap-2 min-w-0 flex-1 text-left outline-none cursor-pointer"
            >
              <span class="flex items-center gap-2 min-w-0">
                <span
                  v-if="modelValue"
                  class="inline-flex items-center justify-center w-5 h-5 rounded bg-surface-variant text-text-main shrink-0"
                >
                  <DynamicLucideIcon
                    :name="modelValue"
                    icon-class="w-3.5 h-3.5"
                  />
                </span>
                <Smile
                  v-else
                  class="w-4 h-4 text-text-muted/70 shrink-0"
                />
                <span :class="['truncate', modelValue ? 'text-text-main font-medium' : 'text-text-muted']">
                  {{ modelValue ? formatIconDisplayName(modelValue) : placeholder }}
                </span>
              </span>
              <ChevronDown
                v-if="!modelValue"
                class="w-3.5 h-3.5 text-text-muted shrink-0"
              />
            </button>
          </PopoverTrigger>

          <AppTooltip
            v-if="modelValue"
            text="Icon entfernen"
          >
            <button
              type="button"
              aria-label="Icon entfernen"
              class="p-0.5 rounded text-text-muted hover:text-text-main hover:bg-surface-hover transition cursor-pointer shrink-0"
              @click="$emit('update:modelValue', null)"
            >
              <X class="w-3.5 h-3.5" />
            </button>
          </AppTooltip>
        </div>
      </PopoverAnchor>

      <PopoverPortal>
        <PopoverContent
          align="start"
          :side-offset="6"
          class="z-[60] w-72 rounded-xl border border-border bg-surface p-2.5 text-text-main shadow-2xl outline-none space-y-2"
        >
          <div class="relative">
            <Search class="w-3.5 h-3.5 text-text-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              v-model="search"
              type="text"
              placeholder="Icon suchen, z. B. code, bug, coffee..."
              class="h-8 w-full pl-8 pr-2.5 rounded-lg bg-surface-variant/60 border border-border/80 text-xs text-text-main placeholder:text-text-muted outline-none focus:border-primary transition"
            >
          </div>

          <div
            v-if="filteredIcons.length > 0"
            class="grid grid-cols-6 gap-1 max-h-52 overflow-y-auto pr-0.5"
          >
            <AppTooltip
              v-for="iconName in filteredIcons"
              :key="iconName"
              :text="iconName"
            >
              <button
                type="button"
                :class="[
                  'inline-flex items-center justify-center h-9 rounded-lg border transition cursor-pointer',
                  isSelected(iconName)
                    ? 'bg-primary/15 text-primary border-primary/40'
                    : 'bg-surface-variant/30 text-text-muted border-transparent hover:text-text-main hover:bg-surface-hover hover:border-border',
                ]"
                @click="selectIcon(iconName)"
              >
                <DynamicLucideIcon
                  :name="iconName"
                  icon-class="w-4 h-4"
                />
              </button>
            </AppTooltip>
          </div>

          <p
            v-else
            class="py-6 text-center text-xs text-text-muted"
          >
            Kein Icon gefunden
          </p>
        </PopoverContent>
      </PopoverPortal>
    </PopoverRoot>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { PopoverAnchor, PopoverContent, PopoverPortal, PopoverRoot, PopoverTrigger } from 'reka-ui';
import { ChevronDown, Search, Smile, X } from 'lucide-vue-next';
import AppTooltip from './AppTooltip.vue';
import DynamicLucideIcon from './DynamicLucideIcon.vue';
import { formatIconDisplayName, searchLucideIcons } from './iconPickerCatalog';

const props = withDefaults(
  defineProps<{
    modelValue?: string | null;
    label?: string;
    placeholder?: string;
    size?: 'sm' | 'md';
  }>(),
  { modelValue: null, label: '', placeholder: 'Icon wählen...', size: 'md' }
);

const emit = defineEmits<{ (e: 'update:modelValue', value: string | null): void }>();

const open = ref(false);
const search = ref('');
const filteredIcons = computed(() => searchLucideIcons(search.value));

const isSelected = (iconName: string) =>
  formatIconDisplayName(props.modelValue) === iconName;

const selectIcon = (iconName: string) => {
  emit('update:modelValue', `lucide:${iconName}`);
  open.value = false;
};

watch(open, (isOpen) => {
  if (!isOpen) search.value = '';
});
</script>
