<template>
  <div class="inline-flex flex-col gap-1">
    <label
      v-if="label"
      class="text-xs font-medium text-text-muted"
    >
      {{ label }}
    </label>

    <SelectRoot
      :model-value="internalValue"
      :disabled="disabled"
      @update:model-value="onUpdate"
    >
      <SelectTrigger
        :class="[
          'inline-flex items-center justify-between gap-2 rounded-lg border border-border bg-surface text-text-main transition outline-none cursor-pointer select-none',
          'hover:border-primary/50 focus:border-primary focus:ring-1 focus:ring-primary',
          'disabled:opacity-50 disabled:cursor-not-allowed',
          size === 'sm' ? 'h-8 px-2.5 text-xs' : 'h-9 px-3 text-sm',
          triggerClass,
        ]"
      >
        <span class="flex items-center gap-1.5 min-w-0">
          <component
            :is="selectedOption.icon"
            v-if="selectedOption?.icon"
            :class="['w-3.5 h-3.5 shrink-0', selectedOption.iconClass]"
          />
          <SelectValue
            :placeholder="placeholder"
            class="truncate"
          />
        </span>
        <ChevronDown class="w-3.5 h-3.5 text-text-muted shrink-0" />
      </SelectTrigger>

      <SelectPortal>
        <SelectContent
          position="popper"
          :side-offset="4"
          class="min-w-[var(--reka-select-trigger-width)] max-h-64 overflow-hidden rounded-xl border border-border bg-surface text-text-main shadow-lg"
          :class="portalZClass"
        >
          <SelectViewport class="p-1">
            <template
              v-for="opt in normalizedOptions"
              :key="opt.internalValue"
            >
              <SelectSeparator
                v-if="opt.separatorBefore"
                class="my-1 h-px bg-border/60"
              />
              <SelectItem
                :value="opt.internalValue"
                class="relative flex items-center gap-2 rounded-lg py-1.5 pl-2.5 pr-7 text-xs text-text-main cursor-pointer select-none outline-none transition-colors data-[highlighted]:bg-surface-hover data-[state=checked]:text-primary data-[state=checked]:font-medium"
              >
                <component
                  :is="opt.icon"
                  v-if="opt.icon"
                  :class="['w-3.5 h-3.5 shrink-0', opt.iconClass]"
                />
                <div class="flex flex-col min-w-0">
                  <SelectItemText class="truncate">
                    {{ opt.label }}
                  </SelectItemText>
                  <span
                    v-if="opt.description"
                    class="text-[11px] font-normal text-text-muted truncate"
                  >
                    {{ opt.description }}
                  </span>
                </div>
                <SelectItemIndicator class="absolute right-2 inline-flex items-center text-primary">
                  <Check class="w-3.5 h-3.5" />
                </SelectItemIndicator>
              </SelectItem>
            </template>
          </SelectViewport>
        </SelectContent>
      </SelectPortal>
    </SelectRoot>
  </div>
</template>

<script setup lang="ts">
import { computed, type Component } from 'vue';
import {
  SelectContent,
  SelectItem,
  SelectItemIndicator,
  SelectItemText,
  SelectPortal,
  SelectRoot,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
  SelectViewport,
} from 'reka-ui';
import { Check, ChevronDown } from 'lucide-vue-next';
import { usePortalLayerZClass } from './dialogLayerContext';

const portalZClass = usePortalLayerZClass('z-[60]');

export interface AppSelectOption {
  value: string;
  label: string;
  description?: string;
  icon?: Component;
  iconClass?: string;
  separatorBefore?: boolean;
}

const EMPTY_SENTINEL = '__yatt_select_empty__';

const props = withDefaults(
  defineProps<{
    modelValue: string;
    options: AppSelectOption[];
    placeholder?: string;
    label?: string;
    size?: 'sm' | 'md';
    disabled?: boolean;
    triggerClass?: string;
  }>(),
  {
    placeholder: 'Auswählen...',
    label: '',
    size: 'md',
    disabled: false,
    triggerClass: '',
  }
);

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void;
}>();

const toInternal = (val: string) => (val === '' ? EMPTY_SENTINEL : val);
const fromInternal = (val: string) => (val === EMPTY_SENTINEL ? '' : val);

const internalValue = computed(() => toInternal(props.modelValue));

const normalizedOptions = computed(() =>
  props.options.map((opt) => ({
    ...opt,
    internalValue: toInternal(opt.value),
  }))
);

const selectedOption = computed(() =>
  props.options.find((opt) => opt.value === props.modelValue) ?? null
);

const onUpdate = (val: unknown) => {
  emit('update:modelValue', fromInternal(String(val ?? '')));
};
</script>
