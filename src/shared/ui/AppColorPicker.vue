<template>
  <div class="flex flex-col gap-1.5 w-full">
    <label
      v-if="label"
      class="text-xs font-medium text-text-muted select-none"
    >
      {{ label }}
    </label>

    <div class="flex items-center gap-2 flex-wrap">
      <button
        v-for="swatch in QUICK_SWATCHES"
        :key="swatch"
        type="button"
        :aria-label="swatch"
        :class="[
          'w-7 h-7 rounded-full border-2 transition cursor-pointer',
          normalizedColor === swatch
            ? 'border-white scale-110 shadow-sm'
            : 'border-transparent opacity-80 hover:opacity-100 hover:scale-105',
        ]"
        :style="{ backgroundColor: swatch }"
        @click="selectColor(swatch)"
      />

      <PopoverRoot v-model:open="open">
        <AppTooltip text="Weitere Farben & Regler">
          <PopoverTrigger as-child>
            <button
              type="button"
              aria-label="Weitere Farben"
              :class="[
                'inline-flex items-center justify-center w-7 h-7 rounded-full border transition cursor-pointer',
                isCustomColor
                  ? 'border-white scale-110 shadow-sm text-white'
                  : 'border-dashed border-border bg-surface-variant/40 text-text-muted hover:text-text-main hover:border-primary/60',
              ]"
              :style="isCustomColor ? { backgroundColor: normalizedColor } : undefined"
            >
              <Palette class="w-3.5 h-3.5" />
            </button>
          </PopoverTrigger>
        </AppTooltip>

        <PopoverPortal>
          <PopoverContent
            align="start"
            :side-offset="8"
            class="z-[60] w-64 rounded-xl border border-border bg-surface p-3 text-text-main shadow-2xl outline-none space-y-3"
          >
            <!-- 2D Saturation / Brightness Color Area -->
            <ColorAreaRoot
              v-slot="{ style }"
              :model-value="safeColor"
              color-space="hsb"
              x-channel="saturation"
              y-channel="brightness"
              class="block w-full"
              @update:model-value="onColorUpdate"
            >
              <ColorAreaArea
                class="relative w-full h-36 rounded-lg ring-1 ring-inset ring-black/15 cursor-crosshair select-none"
                :style="style"
              >
                <ColorAreaThumb
                  class="block w-4 h-4 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.45),0_1px_3px_rgba(0,0,0,0.35)] focus:outline-none focus:ring-2 focus:ring-primary cursor-grab active:cursor-grabbing"
                  :style="{ backgroundColor: safeColor }"
                />
              </ColorAreaArea>
            </ColorAreaRoot>

            <!-- Hue Slider -->
            <ColorSliderRoot
              :model-value="safeColor"
              channel="hue"
              color-space="hsb"
              class="relative flex items-center select-none touch-none w-full h-4 cursor-pointer"
              @update:model-value="onColorUpdate"
            >
              <ColorSliderTrack class="relative grow h-3 rounded-full ring-1 ring-inset ring-black/15" />
              <ColorSliderThumb
                class="block w-4 h-4 rounded-full bg-white border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.4),0_1px_3px_rgba(0,0,0,0.3)] focus:outline-none focus:ring-2 focus:ring-primary cursor-grab active:cursor-grabbing"
              />
            </ColorSliderRoot>

            <!-- Preview Swatch & Hex Input -->
            <div class="flex items-center gap-2">
              <span
                class="w-7 h-7 rounded-md border border-border shrink-0"
                :style="{ backgroundColor: safeColor }"
              />
              <ColorFieldRoot
                :model-value="safeColor"
                placeholder="#3b82f6"
                class="flex-1"
                @update:model-value="onColorUpdate"
              >
                <ColorFieldInput class="input-text h-7 px-2 py-0 text-xs font-mono" />
              </ColorFieldRoot>
            </div>

            <!-- Curated 18-color palette -->
            <div class="grid grid-cols-9 gap-1.5 pt-2.5 border-t border-border/60">
              <button
                v-for="hex in PALETTE"
                :key="hex"
                type="button"
                :aria-label="hex"
                :class="[
                  'w-5 h-5 rounded-md border-2 transition cursor-pointer',
                  normalizedColor === hex
                    ? 'border-white scale-110 shadow-xs'
                    : 'border-transparent hover:scale-110',
                ]"
                :style="{ backgroundColor: hex }"
                @click="selectColor(hex)"
              />
            </div>
          </PopoverContent>
        </PopoverPortal>
      </PopoverRoot>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import {
  ColorAreaArea,
  ColorAreaRoot,
  ColorAreaThumb,
  ColorFieldInput,
  ColorFieldRoot,
  ColorSliderRoot,
  ColorSliderThumb,
  ColorSliderTrack,
  PopoverContent,
  PopoverPortal,
  PopoverRoot,
  PopoverTrigger,
} from 'reka-ui';
import { Palette } from 'lucide-vue-next';
import AppTooltip from './AppTooltip.vue';

const DEFAULT_COLOR = '#3b82f6';
const HEX_COLOR_RE = /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

const QUICK_SWATCHES = ['#3b82f6', '#10b981', '#8b5cf6', '#f59e0b', '#ef4444', '#ec4899', '#06b6d4', '#64748b'];

const PALETTE = [
  '#ef4444', '#f97316', '#f59e0b', '#eab308', '#84cc16', '#22c55e',
  '#10b981', '#14b8a6', '#06b6d4', '#0ea5e9', '#3b82f6', '#6366f1',
  '#8b5cf6', '#a855f7', '#d946ef', '#ec4899', '#f43f5e', '#64748b',
];

const props = defineProps<{
  modelValue?: string | null;
  label?: string;
}>();

const emit = defineEmits<{ (e: 'update:modelValue', value: string): void }>();

const open = ref(false);

const normalizedColor = computed(() => (props.modelValue || '').trim().toLowerCase());
const safeColor = computed(() => (HEX_COLOR_RE.test(normalizedColor.value) ? normalizedColor.value : DEFAULT_COLOR));
const isCustomColor = computed(() => Boolean(normalizedColor.value) && !QUICK_SWATCHES.includes(normalizedColor.value));

const selectColor = (hex: string) => {
  emit('update:modelValue', hex);
};

const onColorUpdate = (value: string | object) => {
  if (typeof value === 'string') {
    emit('update:modelValue', value.toLowerCase());
  }
};
</script>
